/* 함께하기에서 한 경기에 모인 사람들. 종목은 이것만 보고 친구의 이름, 모습, 소식을 안다.
   소식 한 줄은 [값, 시각, 끝났는지, 종목마다 다른 것]이다. 값은 거리나 점수 */
import { seeded } from './rules.ts';
import type { Look } from './athlete.ts';
import { myLook, save } from './save.ts';
import { gameOf, net, renewed, type Start } from './net.ts';
import { lookOf, start } from './room.ts';

export interface Seat { id: string; name: string; look: Look; me: boolean }
export interface News { value: number; t: number; fin: boolean; more: string[] }
export class Party {
  readonly race: Start; readonly track: number; readonly watch: boolean;
  /** 같은 조의 자리. NPC 자리는 null */
  readonly seats: (Seat | null)[]; readonly me: number; readonly news = new Map<string, News>(); readonly limit: number;
  /** 도중에 새로 고침하고 돌아왔는지 */
  readonly back: boolean; onNews: (id: string, n: News) => void = () => {}; /** 값이 두 칸뿐인 소식(1대1의 버튼 기록) */ readonly raws = new Map<string, string[]>(); onRaw: (key: string, body: string[]) => void = () => {};
  private readonly gun: number; private over = false; private last: string | null = null; private asked = 0;
  constructor(race: Start, track: number, watch: boolean) {
    const late = net.now() - race.at; this.race = race; this.track = track; this.watch = watch; this.gun = performance.now() - late; this.back = late > 0 && !watch; this.limit = gameOf(race.g).limit;
    this.seats = race.tracks[track].map(id => id ? this.seat(id) : null); this.me = watch ? -1 : race.tracks[track].indexOf(net.id);
    const roads = watch ? race.tracks.map((_, i) => i % 4).filter((x, i, l) => l.indexOf(x) === i) : [track % 4];
    net.hear(roads, race.n, (key, b) => { if (b.length < 3) { this.raws.set(key, b); this.onRaw(key, b); return; } const n = { value: Number(b[0]) || 0, t: Number(b[1]) || 0, fin: b[2] === '1', more: b.slice(3) }; this.news.set(key, n); if (key !== net.id) this.onNews(key, n); });
  }
  seat(id: string): Seat { const me = id === net.id, m = net.known.get(id), n = parseInt(id, 36) % 6 || 0; return { id, me, name: me ? save.nick || '나' : m?.name ?? '친구', look: me ? myLook() : lookOf(m ?? { hair: n, col: n, acc: 0 }) }; }
  /** 모두가 함께 쓰는 시계(초). 0이 출발 신호 */
  get t() { return (performance.now() - this.gun) / 1000; }
  get st() { return this.race.st; }
  /** 모두 새 화면이라 새 난이도로 하는 경기 */
  get renewed() { return renewed(this.race); }
  /** 같은 조는 어느 기기에서나 같은 무작위 수를 얻는다. salt가 다르면 다른 줄기 */
  rnd(salt = 0) { return seeded(this.race.seed + this.track * 7919 + salt * 104729); }
  /** 조가 여럿일 때의 이름 */
  get group() { return this.race.tracks.length > 1 && !gameOf(this.race.g).pair ? this.track + 1 + '조' : ''; }
  /** 아직 끝나지 않은 친구의 기록 칸에 쓸 말 */
  wait(id: string) { return this.gone(id) ? '나갔어요' : this.t > this.limit ? '기록 없음' : '하는 중'; }
  gone(id: string) { return !net.mates.some(m => m.id === id); }
  tell(value: number, t: number, fin: boolean, ...more: (string | number)[]) {
    const s = [Math.round(value * 100) / 100, Math.round(t * 1000) / 1000, fin ? 1 : 0, ...more].join(); if (s === this.last) return; this.last = s; net.post(this.track % 4, net.id, s);
  }
  raw(key: string, body: string) { net.post(this.track % 4, key, body); }
  past() { return net.mineOf(this.track % 4, this.race.n); }
  /** 내 경기가 끝났다. 방장이 다음 판을 시작할 수 있게 알린다 */
  done() { if (!this.over && !this.watch) net.done(this.race.n); this.over = true; }
  /** 시상식 아래의 오른쪽 버튼 */
  get next(): { label: string; go: (() => void) | null } {
    if (!net.host) return { label: '곧 또 시작해요!', go: null }; if (!net.free || performance.now() - this.asked < 2500) return { label: '친구들 기다리는 중', go: null };
    return { label: '한 판 더!', go: () => { this.asked = performance.now(); start(); } };
  }
}
