/* 고를 수 있는 종목의 목록. 다 만든 종목만 여기에 넣는다. 여기에 없으면 화면에 나오지 않는다 */
import { NPCS } from './rules.ts';
import type { Sport } from './play.ts';
import { SWIM } from './swim.ts';
import { ARCHERY } from './archery.ts';
import { BAR } from './bar.ts';
import { JAVELIN, JUMP } from './field.ts';
import { FENCE } from './fence.ts';
import { TKD } from './tkd.ts';
import { OMOK } from './omok.ts';
const look = (id: string) => NPCS.find(n => n.id === id)!.look;
const RUN: Sport = { id: 'run', name: '100m 달리기', ask: '누구랑 달릴래?', colors: ['#ffd9a8', '#ff8f6b'], kit: 'track', pose: 'run', rivals: [['easy', 'turtle'], ['zip', 'bolt'], ['champ']].map(a => a.map(look)), make: null, board: { full: 100, text: n => n.fin ? n.t.toFixed(2) + '초' : Math.floor(n.value) + 'm', order: () => 0 } };
export const SPORTS: Sport[] = [RUN, SWIM, ARCHERY, BAR, JUMP, JAVELIN, FENCE, TKD, OMOK];
export const sportOf = (id: string) => SPORTS.find(s => s.id === id) ?? RUN;
