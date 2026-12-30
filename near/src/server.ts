/* 이 브라우저가 맡는 작은 서버. 게임이 쓰는 파이어베이스 실시간 데이터베이스의 통신 약속을 흉내 내고,
   공개판과 같은 database.rules.json으로 지킨다. 선생님 PC판(pc/)의 db.go, rules.go와 같은 일을 한다 */
export type Json = null | boolean | number | string | { [k: string]: Json };
type Tree = { [k: string]: Json };
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k); // Object.hasOwn은 옛 아이패드(iOS 15.3까지)에 없다
const isTree = (v: unknown): v is Tree => typeof v === 'object' && v !== null, split = (p: string) => p.split('/').filter(Boolean);
export const at = (v: Json, path: string[]): Json => { for (const k of path) { if (!isTree(v) || !own(v, k)) return null; v = v[k]; } return v; };
/** 지나는 가지만 새로 만든다. 빈 가지는 없앤다 */
export function put(v: Json, path: string[], val: Json): Json {
  if (!path.length) return val; const old = isTree(v) ? v : {}, next: Tree = Object.assign(Object.create(null), old), kid = put(own(old, path[0]) ? old[path[0]] : null, path.slice(1), val);
  if (kid === null) delete next[path[0]]; else next[path[0]] = kid; return Object.keys(next).length ? next : null;
}
function clean(v: unknown, now: number): Json {
  if (!isTree(v)) return (v ?? null) as Json; if ('.sv' in v) return v['.sv'] === 'timestamp' ? now : null; if ('.value' in v) return clean(v['.value'], now);
  const out: Tree = Object.create(null); for (const [k, x] of Object.entries(v)) { const c = clean(x, now); if (c !== null && k !== '.priority') out[k] = c; } return Object.keys(out).length ? out : null;
}

/* ----- 규칙 ----- */
class Snap {
  constructor(private root: Json, private path: string[]) {}
  child(p: string) { if (typeof p !== 'string') throw 0; return new Snap(this.root, [...this.path, ...split(p)]); }
  parent() { if (!this.path.length) throw 0; return new Snap(this.root, this.path.slice(0, -1)); }
  val() { return at(this.root, this.path); } exists() { return this.val() !== null; }
  isString() { return typeof this.val() === 'string'; } isNumber() { return typeof this.val() === 'number'; } isBoolean() { return typeof this.val() === 'boolean'; }
  hasChildren(names: string[] = []) { const v = this.val(); return isTree(v) && names.every(n => own(v, n)); }
}
type Vars = Record<string, string>;
type Test = (root: Snap, data: Snap, newData: Snap, now: number, $: Vars) => unknown;
interface Rule { read?: Test; write?: Test; valid?: Test; kids: Record<string, Rule>; name: string; any?: Rule }
Object.defineProperty(String.prototype, 'matches', { value(this: string, r: RegExp) { return r.test(this); } }); // 규칙의 식은 이것만 빼면 자바스크립트와 같다
function build(m: Record<string, unknown>): Rule {
  // 식은 저장소의 규칙 파일에서만 온다. 손님이 보낸 글은 여기 들어오지 않는다
  const test = (v: unknown) => typeof v === 'boolean' ? () => v : new Function('root', 'data', 'newData', 'now', '$', 'return (' + String(v).replace(/\$([A-Za-z_]\w*)/g, '$.$1') + ')') as Test, r: Rule = { kids: {}, name: '' };
  for (const [k, v] of Object.entries(m)) { if (k === '.read') r.read = test(v); else if (k === '.write') r.write = test(v); else if (k === '.validate') r.valid = test(v); else if (k[0] === '.') continue; else { const c = build(v as Record<string, unknown>); if (k[0] === '$') { c.name = k.slice(1); r.any = c; } else r.kids[k] = c; } } return r;
}
const step = (r: Rule, k: string, $: Vars): [Rule | undefined, Vars] => own(r.kids, k) ? [r.kids[k], $] : r.any ? [r.any, { ...$, [r.any.name]: k }] : [undefined, $];
const yes = (t: Test, old: Json, next: Json, path: string[], now: number, $: Vars) => { try { return t(new Snap(old, []), new Snap(old, path), new Snap(next, path), now, $) === true; } catch { return false; } };
function mayRead(r: Rule | undefined, root: Json, path: string[], now: number) { let $: Vars = {}; for (let i = 0; r; i++) { if (r.read && yes(r.read, root, root, path.slice(0, i), now, $)) return true; if (i === path.length) return false; [r, $] = step(r, path[i], $); } return false; }
function check(r: Rule, old: Json, next: Json, path: string[], now: number, $: Vars): boolean {
  const v = at(next, path); if (v === null) return true; if (r.valid && !yes(r.valid, old, next, path, now, $)) return false;
  return !isTree(v) || Object.keys(v).every(k => { const [c, more] = step(r, k, $); return !c || check(c, old, next, [...path, k], now, more); });
}
/** 위에서부터 한 곳이라도 허락하면 쓸 수 있고, 지나는 자리와 그 아래의 검사를 모두 지나야 한다 */
function mayWrite(r: Rule | undefined, old: Json, next: Json, path: string[], now: number) {
  let $: Vars = {}, ok = false;
  for (let i = 0; r; i++) { const p = path.slice(0, i); ok ||= !!r.write && yes(r.write, old, next, p, now, $); if (i === path.length) return ok && check(r, old, next, path, now, $); if (r.valid && at(next, p) !== null && !yes(r.valid, old, next, p, now, $)) return false; [r, $] = step(r, path[i], $); } return ok;
}

/* ----- 통신 약속 ----- */
export interface Client { hear(text: string): void; gone(): void }
interface Ear { send: (text: string) => void; ears: Map<string, string[]>; later: { merge: boolean; path: string; val: unknown }[]; left: number; parts: string }
const PASSING = ['halls', 'rooms', 'conntest'];
export class Server {
  root: Json; private rule: Rule; private all = new Set<Ear>(); private last = 0; /** 남길 것이 바뀌었을 때 */ onKeep = () => {};
  constructor(rules: { rules: unknown }, kept: Json, private secret: (n: number, from?: string) => string) {
    this.rule = build(rules.rules as Record<string, unknown>); this.root = clean(kept, Date.now()); const classes = at(this.root, ['classes']); if (isTree(classes)) for (const c of Object.keys(classes)) this.root = put(this.root, ['classes', c, 'on'], null);
    if (at(this.root, ['boss']) === null) { const key = secret(20), s = secret(12, 'abcdefghjkmnpqrstuvwxyz'); this.root = put(put(this.root, ['boss', key], { s, at: Date.now() }), ['schools', s], key); }
  }
  get size() { return this.all.size; }
  /** 남길 것. 경기 방은 지나가는 것이라 뺀다 */
  kept() { return PASSING.reduce((v, k) => put(v, [k], null), this.root); }
  /** 이 기기의 선생님이 열 주소 끝: 먼저 만든 반이 있으면 그 반, 없으면 새 반 만들기 */
  door() {
    const keys = at(this.root, ['keys']), made = (c: string) => Number(at(this.root, ['classes', c, 'made'])) || 0, mine = isTree(keys) ? Object.keys(keys).filter(c => made(c)).sort((a, b) => made(b) - made(a))[0] : undefined;
    if (mine) return `#teacher=${mine}-${at(this.root, ['keys', mine])}`; const [[k, v]] = Object.entries(at(this.root, ['boss']) as Tree); return `#boss=${k}-${at(v, ['s'])}`;
  }
  join(host: string, send: (text: string) => void): Client {
    const e: Ear = { send, ears: new Map(), later: [], left: 0, parts: '' }; let on = true; this.all.add(e); send(JSON.stringify({ t: 'c', d: { t: 'h', d: { ts: Date.now(), v: '5', h: host, s: this.secret(16) } } }));
    return { hear: t => { if (on) this.hear(e, t); }, gone: () => { if (!on) return; on = false; this.all.delete(e); for (const l of e.later) this.write(l.merge, split(l.path), l.val); } };
  }
  private hear(e: Ear, t: string) {
    if (!e.left && t.length <= 6 && /^\d+$/.test(t)) { e.left = Math.min(64, +t); return; } // 긴 글은 "몇 조각"을 먼저 알린다. 0은 살아 있다는 신호
    if (e.left) { e.parts += t; if (--e.left) return; t = e.parts; e.parts = ''; }
    let m; try { m = JSON.parse(t); } catch { return; } if (m?.t !== 'd' || !m.d) return; const { r, a, b } = m.d; const [s, d] = this.act(e, String(a), b ?? {}); e.send(JSON.stringify({ t: 'd', d: { r, b: { s, d } } }));
  }
  private act(e: Ear, a: string, b: { p?: string; d?: unknown; q?: object }): [string, unknown] {
    const p = split(String(b.p ?? '')), no: [string, unknown] = ['permission_denied', 'Permission denied'];
    if (a === 'q' || a === 'g') { if (b.q && Object.keys(b.q).length) return ['invalid', '조건을 단 읽기는 없습니다']; if (!mayRead(this.rule, this.root, p, Date.now())) return no; if (a === 'g') return ['ok', at(this.root, p)]; e.ears.set(p.join('/'), p); this.push(e, p); }
    else if (a === 'n') e.ears.delete(p.join('/')); else if (a === 'p' || a === 'm') { if (!this.write(a === 'm', p, b.d)) return no; }
    else if (a === 'o' || a === 'om') e.later.push({ merge: a === 'om', path: String(b.p), val: b.d }); else if (a === 'oc') e.later = e.later.filter(l => !under(split(l.path), p)); return ['ok', {}];
  }
  private push(e: Ear, p: string[]) { e.send(JSON.stringify({ t: 'd', d: { a: 'd', b: { p: p.join('/'), d: at(this.root, p) } } })); }
  private write(merge: boolean, base: string[], val: unknown) {
    const now = this.last = Math.max(Date.now(), this.last + 1); // 쓰기마다 시각이 달라야 남의 열쇠를 빌려 쓰지 못한다
    let next = this.root; const paths: string[][] = [], add = (p: string[], v: unknown) => { paths.push(p); next = put(next, p, clean(v, now)); };
    if (merge) { for (const [k, v] of Object.entries(val ?? {})) add([...base, ...split(k)], v); if (!paths.length) return true; } else add(base, val);
    if (!paths.every(p => mayWrite(this.rule, this.root, next, p, now))) return false; this.root = next; if (paths.some(p => !PASSING.includes(p[0]))) this.onKeep();
    for (const e of this.all) for (const ear of e.ears.values()) { const hit = paths.filter(p => under(p, ear) || under(ear, p)).map(p => p.length > ear.length ? p : ear); if (hit.length) this.push(e, hit.reduce((a, b) => { let n = 0; while (n < a.length && a[n] === b[n]) n++; return a.slice(0, n); })); }
    return true;
  }
}
const under = (p: string[], head: string[]) => head.every((k, i) => p[i] === k);
