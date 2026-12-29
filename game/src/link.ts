/* 1대1 경기(versus.ts)를 방의 소식(party.ts)에 잇는다 */
import type { Side } from './rules.ts';
import { net } from './net.ts';
import type { Party } from './party.ts';
import { Duet, HZ, Inbox, MARK, PART, RULES, partKey, readPart, writePart, type Sim } from './versus.ts';

export class Link<S extends Sim<S>> {
  readonly duet: Duet<S>; private party: Party; private inbox = new Inbox(); private ready: boolean; private sent = 0; private at = -9; private part = 0; private readonly foe: string; private theirs = 1;
  constructor(party: Party, start: S) {
    const seat = party.me as 0 | 1; this.party = party; this.duet = new Duet(start, seat); this.foe = party.seats[1 - seat]!.id; this.ready = !party.back;
    party.onRaw = (key, body) => { if (body.length === 2 && key.startsWith(this.foe.slice(0, 6))) { const i = parseInt(key.slice(6), 36); if (i === MARK) { this.theirs = readPart(body).now; return; } this.inbox.put(i, body); this.duet.heard = Math.max(this.duet.heard, this.inbox.pour(this.duet.logs[1 - seat])); } }; party.raws.forEach((b, k) => party.onRaw(k, b));
    party.raw(partKey(net.id, MARK), writePart([], 0, RULES)); if (party.back) void this.recall();
  }
  /** 새로 고침하고 돌아왔으면 내가 보냈던 버튼부터 다시 읽는다. 그러면 경기 전체가 되살아난다 */
  private async recall() {
    for (let k = 0; k < 20 && !this.ready; k++) try { const all = await this.party.past(), box = new Inbox(); for (const [key, b] of Object.entries(all)) if (b.length === 2 && parseInt(key.slice(6), 36) !== MARK) box.put(parseInt(key.slice(6), 36), b); this.sent = box.pour(this.mine); this.part = Math.floor(this.mine.length / PART); this.ready = true; } catch { await new Promise(r => setTimeout(r, 700)); }
  }
  private get mine() { return this.duet.logs[this.duet.seat]; }
  private get now() { return Math.max(0, Math.floor(this.party.t * HZ)); }
  push(side: Side, up: boolean, late: number) {
    if (!this.ready || this.party.t < 0 || !net.online) return; const now = this.now, l = this.mine, k = Math.max(this.sent, this.duet.sure.tick, l[l.length - 1]?.k ?? 0, now + Math.round(Math.max(-.1, Math.min(0, late)) * HZ)); l.push({ k, c: (side === 'L' ? 0 : 1) + (up ? 2 : 0) }); this.send(now);
  }
  private send(now: number) {
    this.at = this.party.t; this.sent = Math.max(this.sent, now); const l = this.mine, last = Math.floor(l.length / PART); for (; this.part <= last; this.part++) this.party.raw(partKey(net.id, this.part), writePart(l, this.part, this.sent)); this.part = last;
  }
  update() { if (this.ready && this.party.t >= 0 && net.online && this.party.t - this.at > .1) this.send(this.now); if (!this.duet.sure.tick) this.duet.sure.rules = Math.min(RULES, this.theirs); if (this.ready) this.duet.run(this.now); }
  /** 친구가 예전 판을 켜 두었다. 그러면 두 기기 모두 예전 규칙으로 겨룬다 */
  get older() { return this.duet.heard > 0 && this.theirs < RULES; }
  /** 상대 소식이 끊긴 지 몇 초인지 */
  get quiet() { return Math.max(0, this.party.t - this.duet.heard / HZ); }
  /** 상대가 방을 나갔거나 오래 소식이 없다. 내 인터넷이 끊긴 것이면 기다린다 */
  private get left() { return net.online && this.ready && (this.quiet > 12 || (this.quiet > 8 && this.party.gone(this.foe))); }
  /** 규칙 밖에서 끝나는 경우: 상대가 나갔거나, 상대가 기다리다 먼저 끝냈거나, 시간이 너무 지났다 */
  get cut(): { won: boolean | null; why: string } | null { if (this.party.news.get(this.foe)?.more[1] === '1') return { won: false, why: '연결이 끊겨 친구가 이겼어요.' }; if (this.left) return { won: true, why: '친구가 나가서 이겼어요.' }; return this.party.t > this.party.limit - 4 ? { won: null, why: '시간이 다 됐어요.' } : null; }
  /** 화면에 띄울 말 */
  get waiting() { return !net.online || !this.ready ? '인터넷을 다시 잇는 중' : this.party.t > 1 && this.quiet > 2 ? '친구를 기다려요' : ''; }
}
