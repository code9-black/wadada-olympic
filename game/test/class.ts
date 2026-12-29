/* 우리 반의 규칙: 순위, 메달, 축하하는 말, 별명 나누기 */
import { better, duelMark, freeIds, nameOf, omokMark, praise, RULES, ranks, readNames, standing, stars, tidy, type Board } from '../src/class-rules.ts';
import { PLAIN, packLook, readLook } from '../src/look.ts';
const check = (name: string, ok: boolean, more: unknown = '') => { console.log(ok ? '통과' : '실패', name, more); if (!ok) process.exitCode = 1; };
const kid = (id: string, ok = true) => ({ id, name: '별명' + id, look: '0001100', ok, at: 1 }), b: Board = { kids: ['1', '2', '3', '4'].map(i => kid(i, i !== '4')), best: { run: [{ id: '1', v: 17, at: 5 }, { id: '2', v: 16.5, at: 6 }, { id: '3', v: 17, at: 4 }, { id: '9', v: 9, at: 1 }], jump: [{ id: '1', v: 5, at: 7 }, { id: '4', v: 5.5, at: 8 }] } };
check('달리기는 빠른 쪽이 앞, 같으면 먼저 세운 쪽, 빠진 아이는 제외', ranks(b, 'run').map(x => x.id).join('') === '231');
check('멀리뛰기는 먼 쪽이 앞', ranks(b, 'jump').map(x => x.id).join('') === '41');
check('메달: 금이 같으면 은, 동 순서', stars(b).map(x => x.id).join('') === '2413', stars(b).map(x => x.id + ':' + x.medals).join(' '));
check('축하하는 말', praise(b, 'run', '1', 17.5) === null && praise(b, 'run', '1', 17) === null && praise(b, 'run', '1', 16)!.includes('신기록') && praise(b, 'run', '1', 16.8)!.includes('2등') && praise(b, 'swim', '1', 25)!.includes('첫 기록') && praise(b, 'run', '4', 20)!.includes('4등'));
check('오목은 단계가 높을수록 앞서고 서버가 받는 수', [0, 1, 2, 3, 4].every(i => { const lo = tidy(omokMark(i, 1)), hi = tidy(omokMark(i, 95)); return hi > lo && hi < 300 && (i === 0 || lo > omokMark(i - 1, 95)) && RULES.omok.text(tidy(omokMark(i, 80))) === `${i + 1}단계 20수 승리`; }));
check('대결은 이긴 단계가 먼저', better('tkd', duelMark(2, 1), duelMark(1, 60)) && duelMark(0, 500) === 99);
check('확인하지 않은 별명은 가린다', nameOf(b.kids[3]) === '새 친구 4' && nameOf(b.kids[0]) === '별명1');
check('빈 번호', freeIds(b, 2).join() === '5,6' && freeIds({ kids: [kid('1'), kid('3')], best: {} }, 2).join() === '2,4');
check('붙여 넣은 별명 나누기', readNames(' 별이\n하늘, 콩이\t별이\r\n\n아주아주긴별명이에요,별명1', b).join('|') === '별이|하늘|콩이|아주아주긴별');
check('모습은 그대로 오가고 세 자리도 읽는다', packLook(readLook('5562115')) === '5562115' && packLook(readLook('123')) === '1231100' && packLook(readLook('9x')) === packLook(PLAIN));
check('소수 둘째 자리까지', tidy(16.404) === 16.4);
const doors: Board = { ...b, kids: [{ ...kid('1', false), at: 5 }, { ...kid('2', false), at: 15 }, { ...kid('3'), at: 15 }], gate: { m: 'ask', at: 10 }, bar: ['3'] };
check('접속 권한: 먼저 온 아이는 그대로, 나중 아이는 허락을 기다리고, 막은 아이는 못 들어온다', doors.kids.map(k => standing(doors, k)).join() === 'in,wait,bar' && standing({ ...doors, gate: null }, doors.kids[1]) === 'in' && standing(b, b.kids[3]) === 'in');
