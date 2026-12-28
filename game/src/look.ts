/* 내 선수의 모습을 고르는 값. 서버에는 숫자 일곱 개로만 보낸다: 머리, 옷 색, 액세서리, 키, 몸, 성별, 운동화.
   모두 겉모습일 뿐이고 어느 종목에서도 실력에는 영향이 없다 */
export interface Looks { hair: number; col: number; acc: number; tall: number; build: number; sex: number; shoe: number }
export const PLAIN: Looks = { hair: 0, col: 0, acc: 0, tall: 1, build: 1, sex: 0, shoe: 0 };
/** 고를 수 있는 가짓수 */
export const COUNT: Looks = { hair: 6, col: 6, acc: 7, tall: 3, build: 3, sex: 2, shoe: 6 };
const KEYS = ['hair', 'col', 'acc', 'tall', 'build', 'sex', 'shoe'] as const;
export const packLook = (l: Looks) => KEYS.map(k => l[k]).join('');
/** 세 자리만 오는 예전 판의 모습도 읽는다 */
export function readLook(s: unknown): Looks {
  const v = String(s ?? ''), o = { ...PLAIN }; KEYS.forEach((k, i) => { const n = i < v.length ? Number(v[i]) : NaN; if (n >= 0 && n < COUNT[k]) o[k] = n; }); return o;
}
export function anyLook(): Looks { const o = { ...PLAIN }; for (const k of KEYS) o[k] = Math.random() * COUNT[k] | 0; return o; }
