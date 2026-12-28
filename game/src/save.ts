/* 이 기기에만 남는 저장. 막혀 있어도 게임은 된다 */
import { SHIRTS, type Look } from './athlete.ts';
const KEY = 'wadada.v2', OLD = 'wadada.v1'; // 경기가 길어져서 예전 기록은 쓰지 않고 별명, 모습, 뱃지만 옮긴다
export const save = {
  nick: '', look: { hair: 0, col: 0, acc: 0 }, best: { touch: null as number | null, key: null as number | null },
  recent: [] as number[], badges: [] as number[], sound: true, stage: 0
};
try {
  const was = JSON.parse(localStorage.getItem(OLD) || '{}'), o = JSON.parse(localStorage.getItem(KEY) || 'null') ?? { nick: was.nick, look: was.look, badges: was.badges, sound: was.sound };
  for (const k of Object.keys(save)) if (o[k] !== undefined && o[k] !== null) (save as Record<string, unknown>)[k] = o[k];
} catch { /* 처음 상태로 시작 */ }
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* 저장 없이 계속 */ } };
export const myLook = (): Look => ({ hair: save.look.hair, hairC: '#3b2a20', shirt: SHIRTS[save.look.col], skin: '#f7cfa5', acc: save.look.acc });
