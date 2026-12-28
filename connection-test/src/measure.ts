export const TEST_MS = 15000;
export const SEND_EVERY_MS = 100; // 계획서 11장: 위치를 0.1초마다 보낸다
export const TICKS = TEST_MS / SEND_EVERY_MS;

/** 한 기기가 잰 결과. 시간은 모두 ms. */
export interface Result {
  /** 내 움직임이 친구 화면에 닿는 시간(왕복의 절반)의 가운데 값 */
  delay: number;
  /** 100번 중 95번은 이 시간 안에 닿는다 */
  slow: number;
  /** 친구 소식이 가장 오래 끊긴 시간 */
  gap: number;
  /** 받은 소식의 비율(%) */
  got: number;
  /** 실시간 통로(WebSocket)를 썼는지 */
  ws: boolean;
  /** 시험 중 화면이 꺼지거나 다른 앱으로 갔는지 */
  hidden: boolean;
}

export type Level = "good" | "care" | "bad";

const atPercent = (sorted: number[], p: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

export class Recorder {
  private readonly sentAt = new Map<number, number>();
  private readonly delays: number[] = [];
  private readonly arrivals = new Map<string, number[]>();
  private readonly startedAt = performance.now();
  hidden = document.hidden;

  constructor(peers: string[]) {
    for (const id of peers) this.arrivals.set(id, []);
  }

  sent(tick: number) {
    this.sentAt.set(tick, performance.now());
  }

  answered(tick: number) {
    const at = this.sentAt.get(tick);
    if (at !== undefined) this.delays.push((performance.now() - at) / 2);
  }

  arrived(id: string) {
    this.arrivals.get(id)?.push(performance.now());
  }

  /** 답이나 소식이 하나도 없으면 null */
  finish(ws: boolean): Result | null {
    const lists = [...this.arrivals.values()];
    if (!this.delays.length || !lists.some((l) => l.length)) return null;
    const sorted = [...this.delays].sort((a, b) => a - b);
    let gap = 0;
    let count = 0;
    for (const list of lists) {
      count += Math.min(list.length, TICKS);
      // 끝까지 못 받은 경우도 끊긴 시간으로 센다
      const marks = [this.startedAt, ...list, Math.max(this.startedAt + TEST_MS, list[list.length - 1] ?? 0)];
      for (let i = 1; i < marks.length; i++) gap = Math.max(gap, marks[i] - marks[i - 1]);
    }
    return {
      delay: Math.round(atPercent(sorted, 0.5)),
      slow: Math.round(atPercent(sorted, 0.95)),
      gap: Math.round(gap),
      got: Math.round((count / (lists.length * TICKS)) * 100),
      ws,
      hidden: this.hidden,
    };
  }
}

export function parseResult(text: unknown): Result | null {
  if (typeof text !== "string") return null;
  try {
    const r = JSON.parse(text);
    const numbers = [r.delay, r.slow, r.gap, r.got].every((n) => Number.isFinite(n));
    return numbers ? { ...r, ws: r.ws === true, hidden: r.hidden === true } : null;
  } catch {
    return null;
  }
}

/** 100m·수영처럼 위치만 보여 주면 되는 종목. 조금 늦어도 화면에서 이어 그릴 수 있다. */
export function raceLevel(r: Result): Level {
  if (r.slow <= 500 && r.gap <= 1000 && r.got >= 95) return "good";
  if (r.slow <= 1000 && r.gap <= 2500 && r.got >= 80) return "care";
  return "bad";
}

/** 펜싱·태권도처럼 서로 바로 반응해야 하는 종목 */
export function duelLevel(r: Result): Level {
  if (r.delay <= 100 && r.slow <= 200 && r.gap <= 500) return "good";
  if (r.delay <= 180 && r.slow <= 350 && r.gap <= 1000) return "care";
  return "bad";
}

export function worst(levels: Level[]): Level {
  return levels.includes("bad") ? "bad" : levels.includes("care") ? "care" : "good";
}
