/* 친구들과 함께 달리기의 통신: 방, 참가자, 출발 신호, 위치. 화면은 모른다.
   내 선수는 내 기기에서 바로 움직이고, 위치만 0.1초마다 같은 조 친구들에게 보낸다.
   모두 서버 시계에 맞춰 같은 순간에 출발한다. */
import { initializeApp } from 'firebase/app';
import {
  type DataSnapshot, type Database, type Unsubscribe, forceLongPolling, forceWebSockets, get, getDatabase, goOffline, goOnline,
  onChildAdded, onChildChanged, onDisconnect, onValue, ref, remove, set, update
} from 'firebase/database';
import { packLook, readLook, type Looks } from './look.ts';
import { RULE, makePairs, makeTracks, type Sample } from './rules.ts';

const DB = import.meta.env.PUBLIC_DB || 'https://wadada-olympic-default-rtdb.asia-southeast1.firebasedatabase.app';
export const MOST = 32; // 한 방에 들어올 수 있는 사람. 8명씩 네 조
/** offline 인터넷이 끊김, blocked 게임 서버만 막힘, closed 규칙이 아직 안 열림, empty 없는 방, full 꽉 찬 방 */
export type Trouble = 'offline' | 'blocked' | 'closed' | 'empty' | 'full' | 'ended';
export class NetError extends Error { constructor(readonly kind: Trouble) { super(kind); } }
export interface Mate extends Looks { id: string; name: string; watch: boolean; at: number; done: number }
export type Profile = Looks & { name: string };
/** at은 총소리가 나는 서버 시각, tracks는 조마다 여덟 레인의 참가자 번호('' = NPC) */
export interface Start { n: number; at: number; seed: number; st: number; tracks: string[][]; /** 종목 */ g: string; /** 고른 규칙(오목의 렌주룰이면 1) */ rule?: number }
/** 함께 할 수 있는 종목. 순서가 곧 번호라서 뒤에만 더한다. limit은 출발 신호부터 모두 끝났다고 보는 시간(초) */
export const GAMES: { id: string; limit: number; pair?: boolean }[] = [{ id: 'run', limit: RULE.limit }, { id: 'swim', limit: 75 }, { id: 'archery', limit: 75 }, { id: 'bar', limit: 45 }, { id: 'jump', limit: 95 }, { id: 'javelin', limit: 95 }, { id: 'fence', limit: 110, pair: true }, { id: 'tkd', limit: 80, pair: true }, { id: 'omok', limit: 900, pair: true }];
export const gameOf = (id: string) => GAMES.find(k => k.id === id) ?? GAMES[0];
/* 방장이 고른 종목과 NPC 실력을 숫자 하나로 적는다. 데이터베이스가 0에서 2 사이의 숫자만 받기 때문이다. 가까운 정수가 실력, 벗어난 만큼이 종목 */
/* 고른 규칙은 0.004로 더한다. 예전 판은 반올림해서 종목만 읽는다. 출발 신호에서는 씨앗 숫자의 소수 .5가 규칙 1이다(오목은 렌주룰, 양궁은 새 난이도) */
const pack = (st: number, g: string, rule: number) => { const k = Math.max(0, GAMES.findIndex(x => x.id === g)) / 100 + (rule ? .004 : 0); return st === 2 ? 2 - k : st + k; };
/* 어려워진 양궁(2026-12-29)을 아는 화면인지. 새로 고침하지 않은 옛 화면이 한 방에 있으면 바람이 서로 달라져서 불공평하다.
   그래서 새 화면은 들어온 시각 끝에 .5를 붙여 알리고, 선수 모두가 새 화면일 때만 방장이 씨앗 끝에 .5를 붙여 새 난이도로 시작한다 */
const fresh = (m: Mate) => m.at % 1 !== 0, stampAt = (t: number) => Math.floor(t) + .5;

const within = <T>(p: Promise<T>, ms: number, kind: Trouble) => new Promise<T>((ok, no) => { const t = setTimeout(() => no(new NetError(kind)), ms); p.then(v => { clearTimeout(t); ok(v); }, e => { clearTimeout(t); no(e); }); });
/* 새로 고쳐도 같은 자리로 돌아오도록 번호를 이 탭에 적어 둔다 */
function myId() {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  try { const old = sessionStorage.getItem('wadada.id'); if (old && /^[a-z0-9]{8}$/.test(old)) return old; const id = make(); sessionStorage.setItem('wadada.id', id); return id; } catch { return make(); }
}
/* 실시간 통로(WebSocket)가 열려 있는지 짧게 본다. 막혔으면 느린 통로를 쓴다 */
function probeSocket() {
  const u = new URL(DB), ns = u.searchParams.get('ns') ?? u.hostname.split('.')[0];
  return new Promise<boolean>(done => {
    let s: WebSocket | null = null; const end = (ok: boolean) => { clearTimeout(t); try { s?.close(); } catch { /* 이미 닫힘 */ } done(ok); }, t = setTimeout(() => end(false), 4000);
    try { s = new WebSocket(`${u.protocol === 'https:' ? 'wss' : 'ws'}://${u.host}/.ws?v=5&ns=${ns}`); s.onmessage = () => end(true); s.onerror = s.onclose = () => end(false); } catch { end(false); }
  });
}
async function internet() { try { await within(fetch(location.href.split('#')[0], { method: 'HEAD', cache: 'no-store' }), 4000, 'offline'); return true; } catch { return false; } }

let db: Database | null = null, base = Date.now() - performance.now(), offset = 0, finished = 0, offs: Unsubscribe[] = [], posOffs: Unsubscribe[] = [], me: Profile | null = null, joined = 0, digits = 7, watching = false, ticket = 0;
/** 다른 화면도 같은 연결을 쓴다. net.connect() 뒤에만 부른다 */
export const server = () => db!;
export { within };
export const net = {
  /** 방이 모이는 곳. 반마다(또는 학교마다) 따로다. 방에 들어갈 때만 바뀐다 */ zone: '',
  id: myId(), code: '', online: false, npc: 0, game: 'run', rule: 0, mates: [] as Mate[], race: null as Start | null,
  /** 나간 친구도 경기 중에는 이름과 모습이 남는다 */
  known: new Map<string, Mate>(),
  onRace: (_: Start) => {},

  /** 서버 시계로 지금(밀리초) */
  now: () => performance.now() + base + offset,
  get inside() { return this.code !== ''; },
  get mine() { return this.mates.find(m => m.id === this.id); },
  get host() { return this.mates.length > 0 && this.mates[0].id === this.id; },
  get watch() { return watching; },
  /** 앞 경기가 끝났는지. 끊긴 친구를 끝없이 기다리지 않는다 */
  get free() { const r = this.race; return !r || this.now() > r.at + (gameOf(r.g).limit + 3) * 1000 || this.mates.every(m => m.done >= r.n || !r.tracks.some(t => t.includes(m.id))); },

  async connect() {
    const web = net.online ? null : internet(); // 안 될 때 까닭을 바로 말할 수 있게 함께 알아본다
    if (!db) { const socket = await probeSocket(); if (!db) { if (socket) forceWebSockets(); else forceLongPolling(); db = getDatabase(initializeApp({ databaseURL: DB })); onValue(ref(db, '.info/serverTimeOffset'), s => { offset = Number(s.val()) || 0; base = Date.now() - performance.now(); }); onValue(ref(db, '.info/connected'), s => { net.online = s.val() === true; if (net.online && net.code) void announce().catch(() => {}); }); } }
    goOnline(db);
    const limit = Date.now() + 8000; while (!net.online && Date.now() < limit) await new Promise(r => setTimeout(r, 60));
    if (!net.online) throw new NetError(await web ? 'blocked' : 'offline');
  },
  /** 패드가 자다 깨면 이어진 것처럼 보여도 말이 오가지 않을 때가 있다. 짧게 물어보고 답이 없으면 새로 잇는다 */
  async wake() {
    await net.connect(); try { await within(get(ref(db!, `halls/${net.zone}/1000/npc`)), 3000, 'offline'); return; } catch (e) { if (!(e instanceof NetError)) return; }
    goOffline(db!); net.online = false; await net.connect();
  },
  async create(who: Profile) {
    for (let i = 0; i < 25; i++) {
      const code = String(1000 + Math.floor(Math.random() * 9000)), old = await read(code, '');
      if (old.child('players').exists()) continue;
      if (old.exists()) await remove(ref(db!, `halls/${net.zone}/` + code));
      return enter(code, who);
    }
    throw new NetError('full');
  },
  async join(code: string, who: Profile) {
    const p = await read(code, '/players'); if (!p.exists()) throw new NetError('empty');
    if (p.size >= MOST && !p.hasChild(net.id)) throw new NetError('full');
    return enter(code, who);
  },
  leave() {
    if (!net.code || !db) return; const spot = at('players/' + net.id);
    ticket++; for (const f of [...offs, ...posOffs]) f(); offs = []; posOffs = [];
    void onDisconnect(spot).cancel().catch(() => {}); void remove(spot).catch(() => {}); reset();
  },
  profile(who: Profile) { me = who; if (net.code) void announce().catch(() => {}); },
  setWatch(on: boolean) { watching = on; void announce().catch(() => {}); },
  setNpc(st: number) { void set(at('npc'), pack(st, net.game, net.rule)).catch(() => {}); },
  setGame(g: string) { void set(at('npc'), pack(net.npc, g, net.rule)).catch(() => {}); },
  setRule(rule: number) { void set(at('npc'), pack(net.npc, net.game, rule)).catch(() => {}); },
  /** 방장이 출발 신호를 보낸다 */
  start(lead: number) {
    const players = net.mates.filter(m => !m.watch), ids = players.map(m => m.id); if (!ids.length || !net.free) return;
    const r: Start = { n: (net.race?.n ?? 0) + 1, at: Math.round(net.now() + lead * 1000), seed: (Math.random() * 2 ** 31 | 0) + ((net.game === 'omok' ? net.rule : net.game === 'archery' && players.every(fresh)) ? .5 : 0), st: net.npc, g: net.game, tracks: gameOf(net.game).pair ? makePairs(ids) : makeTracks(ids) };
    void set(at('race'), { n: r.n, at: r.at, seed: r.seed, st: r.st, g: r.g, lanes: r.tracks.map(t => t.join(',')).join(';') }).catch(() => {});
  },
  send(track: number, s: Sample, fin: boolean) {
    if (!net.race || !net.code) return;
    void set(at(`pos/${track}/${net.id}`), [net.race.n, s.t.toFixed(3), s.x.toFixed(2), s.v.toFixed(2), fin ? 1 : 0].join()).catch(() => {});
  },
  done(n: number) { finished = n; const m = net.mine; if (m && m.done !== n) { m.done = n; void update(at('players/' + net.id), { d: n }).catch(() => {}); } },
  /** 한 조의 위치만 받는다 */
  follow(track: number, n: number, got: (id: string, s: Sample, fin: boolean) => void) {
    net.unfollow(); const q = at('pos/' + track), hear = (c: DataSnapshot) => { const p = parse(c.val()); if (p && p.n === n) got(c.key!, p.s, p.fin); };
    posOffs = [onChildAdded(q, hear, () => {}), onChildChanged(q, hear, () => {})];
  },
  /** 100m가 아닌 종목의 소식. 첫 칸은 경기 번호, 뒤는 종목마다 다르다. 모두 합쳐 40자까지 */
  post(track: number, key: string, body: string) { if (net.race && net.code) void set(at(`pos/${track}/${key}`), net.race.n + ',' + body).catch(() => {}); },
  hear(tracks: number[], n: number, got: (key: string, body: string[]) => void) {
    net.unfollow(); const hear = (c: DataSnapshot) => { const p = String(c.val() ?? '').split(','); if (Number(p[0]) === n) got(c.key!, p.slice(1)); };
    posOffs = tracks.flatMap(t => { const q = at('pos/' + t); return [onChildAdded(q, hear, () => {}), onChildChanged(q, hear, () => {})]; });
  },
  /** 새로 고침한 뒤 이 경기에서 내가 이미 보낸 것 */
  async mineOf(track: number, n: number) { const out: Record<string, string[]> = {}, all = await read(net.code, '/pos/' + track); all.forEach(c => { const p = String(c.val()).split(','); if (Number(p[0]) === n && c.key!.startsWith(net.id.slice(0, 6))) out[c.key!] = p.slice(1); }); return out; },
  unfollow() { for (const f of posOffs) f(); posOffs = []; },
  /** 새로 고침한 뒤 내가 마지막으로 보낸 자리 */
  async lastOf(track: number, n: number) { const p = parse((await read(net.code, `/pos/${track}/${net.id}`)).val()); return p && p.n === n ? p : null; }
};
const at = (path: string) => ref(db!, `halls/${net.zone}/${net.code}/${path}`);
function parse(v: unknown) {
  const a = String(v ?? '').split(',').map(Number); if (a.length !== 5 || !a.every(isFinite)) return null;
  return { n: a[0], s: { t: Math.max(0, a[1]), x: Math.max(0, Math.min(RULE.dist, a[2])), v: Math.max(0, Math.min(14, a[3])) } as Sample, fin: a[4] === 1 };
}
async function read(code: string, path: string) {
  try { return await within(get(ref(db!, `halls/${net.zone}/` + code + path)), 9000, 'offline'); }
  catch (e) { throw e instanceof NetError ? e : new NetError(/permission/i.test(String(e)) ? 'closed' : 'offline'); }
}
function reset() { net.code = ''; net.mates = []; net.race = null; net.known.clear(); net.npc = 0; net.game = 'run'; net.rule = 0; watching = false; finished = 0; }
/* 내 자리를 알린다. 끊기면 서버가 지우고, 다시 붙으면 되살린다 */
async function announce() {
  const spot = at('players/' + net.id); await onDisconnect(spot).remove();
  const put = () => set(spot, { n: me!.name, l: packLook(me!).slice(0, digits), at: stampAt(joined), w: watching, d: finished });
  // 규칙을 새로 게시하기 전에는 모습을 세 자리만 받는다. 그때는 머리, 옷, 액세서리만 보낸다
  try { await put(); } catch (e) { if (digits === 3) throw e; digits = 3; await put(); }
}
async function enter(code: string, who: Profile) {
  net.leave(); reset(); me = who; net.code = code; joined = Math.round(net.now()); const my = ++ticket;
  try { const old = (await read(code, '/players/' + net.id)).val(); if (old) { joined = Number(old.at) || joined; watching = old.w === true; finished = Number(old.d) || 0; } await within(announce(), 9000, 'offline'); }
  catch (e) { reset(); throw e instanceof NetError ? e : new NetError('closed'); }
  if (my !== ticket) return;
  const gone = () => {};
  offs = [
    onValue(at('players'), s => {
      const list: Mate[] = [];
      s.forEach(c => { const v = c.val(); list.push({ ...readLook(v.l), id: c.key!, name: String(v.n), watch: v.w === true, at: Number(v.at), done: Number(v.d) || 0 }); });
      list.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)); net.mates = list; for (const m of list) net.known.set(m.id, m);
    }, gone),
    onValue(at('npc'), s => { const v = Math.max(0, Math.min(2, Number(s.val()) || 0)); net.npc = Math.round(v); const k = Math.round(Math.abs(v - net.npc) * 1000); net.game = GAMES[Math.round(k / 10)]?.id ?? 'run'; net.rule = k % 10 ? 1 : 0; }, gone),
    onValue(at('race'), s => {
      const v = s.val(); if (!v) { net.race = null; return; }
      const r: Start = { n: Number(v.n), at: Number(v.at), seed: Math.floor(Number(v.seed)), rule: Number(v.seed) % 1 ? 1 : 0, st: Number(v.st), g: String(v.g ?? 'run'), tracks: String(v.lanes).split(';').map(t => t.split(',')) };
      if (net.race?.n === r.n && net.race.at === r.at) return; net.race = r; const k = GAMES.find(x => x.id === r.g); if (k && r.tracks.every(t => t.length === (k.pair ? 2 : 8))) net.onRace(r);
    }, gone)
  ];
}
