/* 렌주룰의 금수. 검은 돌만 3-3, 4-4, 여섯 개 이상(장목)을 못 둔다. 흰 돌은 자유롭고 여섯도 이긴다.
   국제렌주연맹 규칙 9.2, 9.3을 따른다: 딱 다섯이 함께 되면 금수보다 먼저 이긴 것이고,
   열린 넷으로 키울 수 없는(그 자리가 또 금수인) 셋은 셋으로 치지 않는다(거짓 금수).
   판은 테두리를 두른 한 줄 배열로 읽는다: 0 빈 자리, 1 검은 돌, 2 흰 돌, 3 판 밖 */
export const PAD = 4, WIDE = 19 + PAD * 2, STEPS = [1, WIDE, WIDE + 1, WIDE - 1];
export type Foul = '' | '33' | '44' | '6';
export const padded = (c: number) => (Math.floor(c / 19) + PAD) * WIDE + c % 19 + PAD;
/** p를 지나는 검은 줄의 길이 */
const long = (b: Uint8Array, p: number, s: number) => { let n = 1; for (let q = p + s; b[q] === 1; q += s) n++; for (let q = p - s; b[q] === 1; q -= s) n++; return n; };
const joined = (b: Uint8Array, p: number, q: number, s: number) => { const w = q > p ? s : -s; for (let k = p; k !== q; k += w) if (b[k] !== 1) return false; return true; };
/** 빈 자리 p에 검은 돌을 두면 걸리는 금수 */
export function foulAt(b: Uint8Array, p: number): Foul {
  b[p] = 1; const r = judge(b, p); b[p] = 0; return r;
}
function judge(b: Uint8Array, p: number): Foul {
  let over = false; for (const s of STEPS) { const n = long(b, p, s); if (n === 5) return ''; if (n > 5) over = true; } if (over) return '6';
  let fours = 0; const rest: number[] = []; for (const s of STEPS) { // 한 줄에서 딱 다섯이 되는 자리를 센다. 양쪽이 열린 넷은 하나, 가운데가 겹친 두 넷(●●_●●_●●)은 둘
    let first = 0, n = 0; for (let k = -4; k <= 4; k++) { const q = p + s * k; if (b[q] !== 0) continue; b[q] = 1; const hit = long(b, q, s) === 5 && joined(b, q, p, s); b[q] = 0; if (!hit) continue; if (!n) { n = 1; first = q; } else if (q - first !== s * 5) n = 2; } if (n) fours += n; else rest.push(s);
  } if (fours > 1) return '44';
  let threes = 0; for (const s of rest) if (three(b, p, s) && ++threes > 1) return '33'; return '';
}
/** 이 줄이 진짜 열린 셋인지: 한 번 더 두어 열린 넷이 되고, 그 자리가 금수도 다섯도 아니어야 한다 */
function three(b: Uint8Array, p: number, s: number): boolean {
  for (let k = -3; k <= 3; k++) {
    const q = p + s * k; if (b[q] !== 0) continue; b[q] = 1; let ok = long(b, q, s) === 4 && joined(b, q, p, s); if (ok) { let a = q, z = q; while (b[a - s] === 1) a -= s; while (b[z + s] === 1) z += s; ok = b[a - s] === 0 && b[z + s] === 0 && b[a - s * 2] !== 1 && b[z + s * 2] !== 1 && !STEPS.some(d => long(b, q, d) === 5) && judge(b, q) === ''; } b[q] = 0; if (ok) return true;
  } return false;
}
/** 19×19 판을 테두리 두른 판으로 */
export function wrap(board: Uint8Array): Uint8Array { const b = new Uint8Array(WIDE * WIDE).fill(3); for (let c = 0; c < 361; c++) b[padded(c)] = board[c]; return b; }
/** 지금 검은 돌이 못 두는 자리와 까닭 */
export function fouls(board: Uint8Array): Map<number, Foul> { const b = wrap(board), out = new Map<number, Foul>(); for (let c = 0; c < 361; c++) { if (board[c]) continue; const f = foulAt(b, padded(c)); if (f) out.set(c, f); } return out; }
/** 고르는 규칙 */
export const RULE_NAMES = ['자유 규칙', '렌주룰'], RULE_LINES = ['못 두는 자리가 없고, 여섯 개도 이겨요', '검은 돌은 3-3, 4-4, 여섯 개를 못 둬요'];
/** 두 줄로 나눠 보여 줄 때는 |에서 나눈다 */
export const FOUL_WORDS: Record<Exclude<Foul, ''>, string> = { '33': '3-3은 못 둬요!|열린 셋이 두 개 생겨요', '44': '4-4는 못 둬요!|넷이 두 개 생겨요', '6': '여섯 개는 못 둬요!|검은 돌은 딱 다섯만' };
