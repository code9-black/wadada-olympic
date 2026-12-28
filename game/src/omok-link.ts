/* 친구와 두는 오목의 통신. 저마다 자기가 둔 수만 방의 소식 칸(party.raw)에 적고, 두 기록을 합치면 판이 된다.
   새로 고침하고 돌아오면 두 기록을 처음부터 다시 읽어 판을 되살린다 */
import { net } from './net.ts';
import type { Party } from './party.ts';
import { GONE, NPC_PART, PART, Pile, QUIT, Table, keyOf, pack, partOf, type Seat } from './omok-rules.ts';

export const TURN = 30; /** 친구가 사라졌을 때 돌아오기를 기다려 주는 시간(초) */ const PATIENT = 45, BEAT = 4, QUIET = 11;
export class OmokLink {
  readonly table = new Table(); readonly seat: Seat; /** 친구의 번호. NPC면 null */ readonly foe: string | null; ready: boolean; private party: Party; private piles = [new Pile(), new Pile()]; private beat = 0; private beatAt = -9; private heard: number; private away = 0;
  constructor(party: Party) {
    this.party = party; this.seat = party.me as Seat; this.foe = party.seats[1 - this.seat]?.id ?? null; this.ready = !party.back; this.heard = party.t;
    party.onRaw = (key, body) => { if (body.length !== 2 || !this.foe || !key.startsWith(this.foe.slice(0, 6))) return; const i = partOf(key), s = 1 - this.seat; if (i >= NPC_PART) return; this.heard = this.party.t; this.piles[s].put(i, body[1]); this.piles[s].pour(this.table.logs[s]); this.run(); };
    party.raws.forEach((b, k) => party.onRaw(k, b)); if (party.back) void this.recall();
  }
  private run() { if (this.ready) { this.table.run(); if (this.table.over) this.party.done(); } } // 화면이 꺼져 있어도 끝난 것을 방장이 알게 한다
  private async recall() {
    while (!this.ready) try {
      const all = await this.party.past(); for (const [key, b] of Object.entries(all)) if (b.length === 2) { const i = partOf(key), npc = i >= NPC_PART; this.piles[npc ? 1 - this.seat : this.seat].put(npc ? i - NPC_PART : i, b[1]); }
      for (const s of this.foe ? [this.seat] : [0, 1]) this.piles[s].pour(this.table.logs[s]); this.ready = true; this.run();
    } catch { await new Promise(r => setTimeout(r, 800)); }
  }
  /** 한 수를 적는다. NPC의 수도 짝이 없는 아이의 기기가 적는다 */
  add(s: Seat, code: number) { if (!this.ready || this.table.over) return; this.table.logs[s].push(code); this.send(s); this.run(); }
  private send(s: Seat) { const l = this.table.logs[s], i = Math.max(0, Math.floor((l.length - 1) / PART)); this.beatAt = this.party.t; this.party.raw(keyOf(net.id, i + (s === this.seat ? 0 : NPC_PART)), pack(l, i, ++this.beat)); }
  quit() { if (!this.table.over) this.add(this.seat, QUIT); this.party.done(); }
  update(dt: number) {
    const t = this.party.t; if (!this.ready || this.table.over) return; if (net.online && t - this.beatAt > BEAT) this.send(this.seat); if (!this.foe) return;
    if (!net.online) { this.heard = t; this.away = 0; return; } // 내 인터넷이 끊긴 동안은 친구 탓이 아니다
    if (t > 1 && (this.party.gone(this.foe) || t - this.heard > QUIET)) this.away += dt; else this.away = 0;
    if (this.away > PATIENT && this.table.turn !== this.seat) this.add(this.seat, GONE);
  }
  /** 시계를 멈추고 기다려야 하면 화면에 띄울 말 */
  get waiting() { return !net.online || !this.ready ? '인터넷을 다시 잇는 중' : this.away > 1 ? `친구를 기다려요 ${Math.max(0, Math.ceil(PATIENT - this.away))}` : ''; }
  get offline() { return !net.online || !this.ready; }
}
