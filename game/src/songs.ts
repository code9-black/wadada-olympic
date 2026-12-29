/* 자리마다 나올 곡의 목록. 곡을 더하는 방법: MP3를 src/music에 넣고, 아래에 import 한 줄, 목록에 이름 하나를 더한다.
   곡은 게임과 따로 두고 그때 나올 한 곡만 내려받는다(끝의 ?url이 그 표시). 출처는 src/sound/CREDITS.md에 적는다 */
import whistle from './music/whistle.mp3?url';
import swing from './music/swing.mp3?url';
import march from './music/march.mp3?url';
import ukulele from './music/ukulele.mp3?url';

/** 첫 화면, 함께하기 대기실, 시상식(결과 화면), 오목 */
export type Place = 'title' | 'lobby' | 'award' | 'omok';
export const SONGS: Record<Place, string[]> = {
  title: [whistle, swing, ukulele],
  lobby: [march, whistle],
  award: [swing],
  omok: [ukulele]
};
/** 자리마다 음악의 크기. 경기 소리가 있는 곳은 작게 */
export const LOUD: Record<Place, number> = { title: 1, lobby: .6, award: .5, omok: .45 };
/** 바로 앞에 나온 곡은 빼고 아무 곡이나 고른다. 한 곡뿐이면 그 곡 */
export function pick(list: string[], last: string, dice = Math.random()) {
  const rest = list.filter(s => s !== last), from = rest.length ? rest : list; return from[Math.min(from.length - 1, dice * from.length | 0)];
}
