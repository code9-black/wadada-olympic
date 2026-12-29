/* 이 기기에만 남는 저장. 막혀 있어도 게임은 된다.
   패드 하나를 여러 아이가 쓰면 아이마다 칸(slot)이 따로 있다. 빈 칸 이름은 반에 들어가지 않았을 때 */
import { SHIRTS, SHOES, type Look } from './athlete.ts';
import { PLAIN, type Looks } from './look.ts';
const KEY = 'wadada.v2', OLD = 'wadada.v1'; // 경기가 길어져서 예전 기록은 쓰지 않고 별명, 모습, 뱃지만 옮긴다
/** 종목 하나의 기록. 100m의 기록은 예전부터 쓰던 자리(save 바로 아래)에 그대로 둔다 */
export interface Record1 { best: { touch: number | null; key: number | null }; recent: number[]; badges: number[]; stage: number; /** 고른 규칙(오목) */ rule?: number }
const fresh = () => ({
  sport: 'run', ev: {} as Record<string, Record1>,
  nick: '', look: { ...PLAIN } as Looks, best: { touch: null as number | null, key: null as number | null },
  recent: [] as number[], badges: [] as number[], sound: true, stage: 0,
  /** 종목마다 경기에서 하려고 고른 기술, 연습에서 익힌 기술 */ moves: {} as Record<string, number[]>, learned: {} as Record<string, number[]>
});
export const save = fresh();
let slot = ''; const place = (s: string) => s ? KEY + '.' + s : KEY;
function load() {
  const o0 = fresh(); let o: Record<string, unknown> = {};
  try { const was = slot ? {} : JSON.parse(localStorage.getItem(OLD) || '{}'); o = JSON.parse(localStorage.getItem(place(slot)) || 'null') ?? { nick: was.nick, look: was.look, badges: was.badges, sound: was.sound }; } catch { /* 처음 상태로 시작 */ }
  for (const k of Object.keys(o0)) if (o[k] !== undefined && o[k] !== null) (o0 as Record<string, unknown>)[k] = o[k];
  o0.look = { ...PLAIN, ...o0.look }; Object.assign(save, o0);
}
export const store = () => { try { localStorage.setItem(place(slot), JSON.stringify(save)); } catch { /* 저장 없이 계속 */ } };
/** 다른 아이의 칸으로 바꾼다. 소리와 고른 종목은 기기의 것이라 그대로 둔다. clean이면 비우고 시작한다 */
export function use(s: string, clean = false) {
  const { sound, sport } = save; if (clean) try { localStorage.removeItem(place(s)); } catch { /* 저장이 막힌 기기 */ }
  slot = s; load(); save.sound = sound; save.sport = sport;
}
/** 반 번호가 바뀌었을 때 같은 아이의 옛 칸을 새 칸으로 옮긴다 */
export function adopt(s: string, tail: string) { try { if (localStorage.getItem(place(s))) return; const old = Object.keys(localStorage).find(k => k.startsWith(place('')) && k.endsWith(tail)); if (old) { localStorage.setItem(place(s), localStorage.getItem(old)!); localStorage.removeItem(old); } } catch { /* 저장이 막힌 기기 */ } }
load();
export const rec = (id: string): Record1 => id === 'run' ? save : save.ev[id] ??= { best: { touch: null, key: null }, recent: [], badges: [], stage: 0 };
export const look = (l: Partial<Looks>): Look => ({ hair: (l.hair ?? 0) % 6, hairC: '#3b2a20', shirt: SHIRTS[(l.col ?? 0) % 6], skin: '#f7cfa5', acc: (l.acc ?? 0) % 7, tall: l.tall ?? 1, build: l.build ?? 1, girl: l.sex === 1, shoe: SHOES[(l.shoe ?? 0) % 6] });
export const myLook = (): Look => look(save.look);
