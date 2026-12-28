import { initializeApp } from "firebase/app";
import {
  type Database, forceLongPolling, forceWebSockets, get, getDatabase, onChildAdded, onChildChanged, onDisconnect,
  onValue, ref, remove, serverTimestamp, set,
} from "firebase/database";
import { Recorder, type Result, SEND_EVERY_MS, TICKS, parseResult } from "./measure";

export const MAX_DEVICES = 8;

export interface Device {
  id: string;
  name: string;
  me: boolean;
}

export interface RoomEvents {
  devices(list: Device[]): void;
  poke(id: string): void;
  start(): void;
  progress(id: string, ratio: number): void;
  results(results: Map<string, Result>): void;
  /** 재는 시간이 끝났다. 답을 하나도 못 받았으면 ok가 false */
  finished(ok: boolean): void;
  online(connected: boolean): void;
}

let database: Database | null = null;
let usesSocket = true;

/** 데이터베이스에 붙는다. 실시간 통로가 막혔으면 느린 통로(long polling)로 붙는다. */
export function connect(url: string, socket: boolean): Promise<boolean> {
  if (!database) {
    usesSocket = socket;
    if (socket) forceWebSockets();
    else forceLongPolling();
    database = getDatabase(initializeApp({ databaseURL: url }));
  }
  const db = database;
  return new Promise((resolve) => {
    const timer = setTimeout(() => { off(); resolve(false); }, 20000);
    const off = onValue(ref(db, ".info/connected"), (snap) => {
      if (snap.val() !== true) return;
      clearTimeout(timer);
      setTimeout(() => off());
      resolve(true);
    });
  });
}

const newId = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");

export class Room {
  private readonly id = newId();
  private devices: Device[] = [];
  private recorder: Recorder | null = null;
  private pokes = 0;

  private constructor(
    private readonly db: Database,
    readonly code: string,
    private readonly events: RoomEvents,
  ) {}

  static async create(kind: string, events: RoomEvents): Promise<Room> {
    const db = database!;
    for (let i = 0; i < 20; i++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      const base = ref(db, `conntest/${code}`);
      const old = await get(base);
      if (old.child("devices").exists()) continue;
      if (old.exists()) await remove(base);
      return Room.enter(code, kind, events);
    }
    throw new Error("no-room");
  }

  static async join(code: string, kind: string, events: RoomEvents): Promise<Room> {
    const devices = await get(ref(database!, `conntest/${code}/devices`));
    if (!devices.exists()) throw new Error("empty");
    if (devices.size >= MAX_DEVICES) throw new Error("full");
    return Room.enter(code, kind, events);
  }

  private static async enter(code: string, kind: string, events: RoomEvents): Promise<Room> {
    const room = new Room(database!, code, events);
    await room.listen(kind);
    return room;
  }

  private at(path: string) {
    return ref(this.db, `conntest/${this.code}/${path}`);
  }

  private async listen(kind: string) {
    const announce = async () => {
      await onDisconnect(this.at(`devices/${this.id}`)).remove();
      await set(this.at(`devices/${this.id}`), { kind, at: serverTimestamp() });
    };
    await announce();

    // 끊겼다가 다시 붙으면 서버가 지운 내 자리를 되살린다
    let first = true;
    onValue(ref(this.db, ".info/connected"), (snap) => {
      const connected = snap.val() === true;
      this.events.online(connected);
      if (connected && !first) void announce();
      first = false;
    });

    onValue(this.at("devices"), (snap) => {
      const rows: { id: string; kind: string; at: number }[] = [];
      snap.forEach((child) => {
        rows.push({ id: child.key!, kind: String(child.child("kind").val()), at: Number(child.child("at").val()) });
      });
      rows.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
      this.devices = rows.map((r, i) => ({ id: r.id, name: `${i + 1}번 ${r.kind}`, me: r.id === this.id }));
      this.events.devices(this.devices);
    });

    const startAtEntry = (await get(this.at("start"))).val();
    onValue(this.at("start"), (snap) => {
      const value = snap.val();
      // 서버 시각이 정해지며 값이 두 번 올 수 있으므로 진행 중이면 무시한다
      if (value !== null && value !== startAtEntry && !this.recorder) this.run();
    });

    onChildAdded(this.at("poke"), (snap) => { if (Number(snap.val()) > 0) this.events.poke(snap.key!); });
    onChildChanged(this.at("poke"), (snap) => this.events.poke(snap.key!));

    const moved = (id: string, tick: number) => {
      if (!this.recorder || id === this.id || tick < 1) return;
      this.recorder.arrived(id);
      this.events.progress(id, tick / TICKS);
      if (tick % 3 === 0) void set(this.at(`pong/${id}/${this.id}`), tick);
    };
    onChildAdded(this.at("pos"), (snap) => moved(snap.key!, Number(snap.val())));
    onChildChanged(this.at("pos"), (snap) => moved(snap.key!, Number(snap.val())));

    const answered = (tick: number) => this.recorder?.answered(tick);
    onChildAdded(this.at(`pong/${this.id}`), (snap) => answered(Number(snap.val())));
    onChildChanged(this.at(`pong/${this.id}`), (snap) => answered(Number(snap.val())));

    onValue(this.at("result"), (snap) => {
      const results = new Map<string, Result>();
      snap.forEach((child) => {
        const result = parseResult(child.val());
        if (result) results.set(child.key!, result);
      });
      this.events.results(results);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.recorder) this.recorder.hidden = true;
    });
  }

  poke() {
    void set(this.at(`poke/${this.id}`), ++this.pokes);
  }

  async start() {
    await remove(this.at("result")).catch(() => undefined);
    await set(this.at("start"), serverTimestamp());
  }

  private run() {
    const recorder = new Recorder(this.devices.filter((d) => !d.me).map((d) => d.id));
    this.recorder = recorder;
    this.events.start();
    void remove(this.at(`result/${this.id}`));
    const began = performance.now();
    let tick = 0;
    const timer = setInterval(() => {
      // 타이머가 밀려도 보낸 횟수는 시계에 맞춘다
      const due = Math.min(TICKS, Math.floor((performance.now() - began) / SEND_EVERY_MS));
      while (tick < due) {
        tick++;
        recorder.sent(tick);
        void set(this.at(`pos/${this.id}`), tick);
      }
      this.events.progress(this.id, tick / TICKS);
      if (tick < TICKS) return;
      clearInterval(timer);
      setTimeout(() => void this.finish(recorder), 2500); // 늦게 오는 답을 기다린다
    }, SEND_EVERY_MS / 4);
  }

  private async finish(recorder: Recorder) {
    const result = recorder.finish(usesSocket);
    this.recorder = null;
    void remove(this.at(`pos/${this.id}`));
    void remove(this.at(`pong/${this.id}`));
    if (result) void set(this.at(`result/${this.id}`), JSON.stringify(result));
    this.events.finished(result !== null);
  }
}
