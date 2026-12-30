/* 우리 반의 기록 규칙: 순위, 메달, 최고 선수. 화면도 통신도 모른다 */
export interface Kid { id: string; name: string; look: string; /** 선생님이 확인한 별명인지 */ ok: boolean; /** 확인하지 않아도 별명을 보여도 되는지. 허락 없이 바로 들어오는 반이다 */ open?: boolean; /** 명단에 들어온 시각. 번호를 다시 쓰게 되어도 다른 아이로 알아본다 */ at: number }
export interface Best { id: string; v: number; at: number }
export type GateMode = 'ask' | 'shut';
export interface Board {
  kids: Kid[]; best: Record<string, Best[]>; /** 새 친구 받기. 없으면 누구나 바로, ask는 선생님이 허락하면, shut은 받지 않음. at은 문을 닫은 때 */ gate?: { m: GateMode; at: number } | null;
  /** 선생님이 막아 둔 아이 */ bar?: string[]; /** 지금 들어와 있는 아이 */ on?: string[];
  /** 비밀번호가 있는 아이의 자물쇠. c가 명단에 들어온 시각과 같아야 그 아이의 것이다. v가 없으면 예전의 그림 자물쇠라 쓰지 않는다 */ lock?: Record<string, { l: string; c: number; v?: number }>;
  /** 선생님이 붙인 반 이름 */ name?: string; /** 함께 묶인 우리 학교. 초대한 선생님과 초대받은 선생님의 반이 같다 */ school?: string; /** 우리 학교의 다른 반과도 함께하기를 하는지. 아니면 우리 반끼리만 */ wide?: boolean;
}
/** 함께하기 방이 모이는 곳. 다른 곳의 방은 서로 보이지도 들어가지지도 않는다 */
export const zoneOf = (code: string, b: Board) => b.wide && b.school ? b.school : code;
/** 들어와도 되는지. 문을 닫기 전부터 있던 아이와 선생님이 허락한 아이는 그대로 들어온다. 같은 규칙을 데이터베이스도 지킨다 */
export const standing = (b: Board, k: Kid): 'in' | 'wait' | 'bar' => b.bar?.includes(k.id) ? 'bar' : !k.ok && b.gate && k.at > b.gate.at ? 'wait' : 'in';
/** 비밀번호가 있으면 자물쇠 번호, 한 번도 들어온 적이 없으면 빈 글자 */
export const lockOf = (b: Board, k: Kid) => { const o = b.lock?.[k.id]; return o && o.v === 1 && o.c === k.at ? o.l : ''; };
/** 다른 아이가 이미 쓰는 별명인지. 빈칸은 빼고 견준다 */
export const takenBy = (b: Board, name: string, but = '') => { const s = name.replace(/\s/g, ''); return s !== '' && b.kids.some(k => k.id !== but && k.name.replace(/\s/g, '') === s); };
/** 아이가 스스로 넣은 학년, 반, 번호. 선생님 기기만 읽는다. c는 명단에 들어온 시각 */
export interface Seat { g: number; b: number; n: number; c: number }
/** 가장 많은 아이가 넣은 학년과 반. 셋보다 적거나 절반이 안 되면 아직 모른다 */
export function homeRoom(list: Seat[]): string { const n = new Map<string, number>(); for (const s of list) { const k = s.g + '-' + s.b; n.set(k, (n.get(k) ?? 0) + 1); } const [top] = [...n].sort((a, b) => b[1] - a[1]); return top && top[1] >= 3 && top[1] * 2 > list.length ? top[0] : ''; }
/** 모두의 처음 비밀번호 */
export const FIRST = '0000';
interface Rule { low?: boolean; text: (v: number) => string }
/** 대결 종목의 기록: 이긴 단계가 높을수록, 그다음은 점수가 클수록 좋다. 쉬운 상대로 점수를 쌓아도 높은 단계를 이길 수 없다 */
export const duelMark = (stage: number, score: number) => (stage * 100) + Math.max(1, Math.min(99, score));
/** 오목, 펜싱, 태권도는 다섯 단계다. 서버가 300보다 작은 수만 받으므로 4단계는 296과 297 사이, 5단계는 298과 299 사이에 적는다(3단계는 많아야 295. 태권도와 펜싱도 그렇다) */
export const omokMark = (stage: number, score: number) => stage < 3 ? duelMark(stage, stage === 2 ? Math.min(95, score) : score) : 290 + stage * 2 + Math.max(1, Math.min(99, score)) / 100;
const five = (v: number): [number, number] => { const top = v > 296; return [top ? (v > 298 ? 5 : 4) : (v / 100 | 0) + 1, top ? Math.round((v % 1) * 100) : v % 100]; };
const omokText = (v: number) => { const [n, s] = five(v); return `${n}단계 ${100 - s}수 승리`; };
export const RULES: Record<string, Rule> = {
  run: { low: true, text: v => v.toFixed(2) + '초' }, swim: { low: true, text: v => v.toFixed(2) + '초' },
  archery: { text: v => v + '점' }, bar: { text: v => v.toFixed(2) + '점' }, jump: { text: v => v.toFixed(2) + 'm' }, javelin: { text: v => v.toFixed(2) + 'm' },
  fence: { text: v => { const [n, s] = five(v); return `${n}단계 ${s}점 차`; } }, tkd: { text: v => { const [n, s] = five(v); return `${n}단계 ${s}점`; } },
  omok: { text: omokText }
};
export const better = (sport: string, a: number, b: number) => RULES[sport].low ? a < b : a > b;
/** 화면에 보이는 자리까지만 남겨서, 같아 보이는 기록은 정말 같다 */
export const tidy = (v: number) => Math.round(v * 100) / 100;
/** 좋은 기록부터. 같으면 먼저 세운 아이가 앞선다 */
export function ranks(b: Board, sport: string): Best[] {
  const here = new Set(b.kids.map(k => k.id)); return (b.best[sport] ?? []).filter(x => here.has(x.id)).sort((p, q) => p.v === q.v ? p.at - q.at : better(sport, p.v, q.v) ? -1 : 1);
}
export interface Star { id: string; medals: [number, number, number] }
/** 올림픽처럼 금메달, 은메달, 동메달 순서로 견준다. 종목마다 3등까지 메달을 준다 */
export function stars(b: Board): Star[] {
  const all = new Map<string, Star & { last: number }>();
  for (const s of Object.keys(RULES)) ranks(b, s).slice(0, 3).forEach((x, i) => { const o = all.get(x.id) ?? { id: x.id, medals: [0, 0, 0], last: 0 }; o.medals[i]++; o.last = Math.max(o.last, x.at); all.set(x.id, o); });
  return [...all.values()].sort((p, q) => q.medals[0] - p.medals[0] || q.medals[1] - p.medals[1] || q.medals[2] - p.medals[2] || p.last - q.last);
}
/** 새 기록을 넣었을 때 아이에게 해 줄 말. 나아지지 않았으면 null */
export function praise(b: Board, sport: string, id: string, v: number): string | null {
  const all = ranks(b, sport), mine = all.find(x => x.id === id); if (mine && !better(sport, v, mine.v)) return null;
  const rest = all.filter(x => x.id !== id), place = rest.filter(x => !better(sport, v, x.v)).length + 1; if (!rest.length && !mine) return '우리 반 첫 기록이에요!'; if (place === 1) return '우리 반 신기록이에요!'; return `우리 반 ${place}등 기록이에요!`;
}
/** 명단에 비어 있는 번호 */
export function freeIds(b: Board, n: number): string[] { const used = new Set(b.kids.map(k => k.id)), out: string[] = []; for (let i = 1; i < 100 && out.length < n; i++) if (!used.has(String(i))) out.push(String(i)); return out; }
export const nameOf = (k: Kid | undefined) => !k ? '' : k.ok || k.open ? k.name : '새 친구 ' + k.id;
/** 붙여 넣은 글에서 별명을 골라낸다. 줄바꿈, 쉼표, 탭으로 나누고 여섯 글자까지. 이미 있는 별명은 뺀다 */
export function readNames(s: string, b: Board): string[] { const had = new Set(b.kids.map(k => k.name)), out: string[] = []; for (const w of s.split(/[\n\r\t,;，、]+/)) { const n = Array.from(w.trim()).slice(0, 6).join('').slice(0, 6); if (n && !had.has(n)) { had.add(n); out.push(n); } } return out; }
