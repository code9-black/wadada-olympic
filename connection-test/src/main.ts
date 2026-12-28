import qrcode from "qrcode-generator";
import { findDatabaseUrl, inviteLink, readEntry } from "./address";
import { button, el } from "./dom";
import { type Level, type Result, duelLevel, raceLevel, worst } from "./measure";
import { type Probe, probeHttps, probeInternet, probeSocket } from "./probe";
import { type Device, MAX_DEVICES, Room, type RoomEvents, connect } from "./room";
import { CSS } from "./style";

const KINDS = ["패드", "웨일북", "폰", "전자칠판"];

function guessKind(): string {
  const ua = navigator.userAgent;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "패드";
  if (/iPhone|Android.*Mobile/.test(ua)) return "폰";
  if (/Android/.test(ua)) return "패드";
  return "웨일북";
}

document.documentElement.lang = "ko";
document.head.append(el("style", { textContent: CSS }));
const main = el("main");
document.body.append(
  el("header", {}, el("h1", {}, "학교망 연결 시험"), el("p", {}, "와다다 올림픽을 우리 학교 인터넷에서 함께 할 수 있는지 봐요.")),
  main,
);

const entry = readEntry();
let probe: Probe;
let kind = guessKind();

if (entry.db) void checkDevice(entry.db);
else askAddress();

function askAddress(message = "") {
  const input = el("input", { id: "db", placeholder: "https://…firebasedatabase.app", autocomplete: "off", spellcheck: false });
  const error = el("p", { className: "bad" }, message);
  error.setAttribute("role", "alert");
  const label = el("label", { htmlFor: "db" }, "Firebase 데이터베이스 주소");
  const go = () => {
    const db = findDatabaseUrl(input.value.trim());
    if (db) void checkDevice(db);
    else error.textContent = "주소를 찾지 못했어요. firebasedatabase.app으로 끝나는 주소를 붙여 넣어 주세요.";
  };
  input.onkeydown = (e) => { if (e.key === "Enter") go(); };
  main.replaceChildren(
    el("h2", {}, "데이터베이스 주소를 붙여 넣어 주세요"),
    label, input, error,
    button("시험 시작", "main", go),
    el("p", { className: "note" }, "선생님 기기에서 한 번만 하면 돼요. 다른 기기는 QR로 들어와요."),
  );
}

async function checkDevice(db: string) {
  const list = el("ul", { className: "checks" });
  const line = (text: string) => {
    const value = el("b", {}, "확인 중");
    list.append(el("li", {}, el("span", {}, text), value));
    return (level: Level, word: string) => {
      value.className = level;
      value.textContent = word;
    };
  };
  const say = el("p", { className: "say" });
  say.setAttribute("role", "status");
  const next = el("div");
  main.replaceChildren(el("h2", {}, "이 기기가 Firebase에 닿는지"), list, say, next);
  const again = () => next.append(el("div", { className: "row" },
    button("다시 확인", "main", () => location.reload()),
    button("주소 바꾸기", "", () => askAddress()),
  ));

  const net = line("인터넷");
  const https = line("Firebase 주소 열기");
  const socket = line("실시간 통로");
  const both = line("데이터베이스 접속");

  const [internet, httpsState, socketOk] = await Promise.all([
    probeInternet().then((ok) => { net(ok ? "good" : "bad", ok ? "됨" : "안 됨"); return ok; }),
    probeHttps(db).then((s) => {
      const words = { ok: "됨", blocked: "안 됨", rules: "규칙 필요", address: "주소 틀림", error: "서버 오류" };
      https(s === "ok" ? "good" : "bad", words[s]);
      return s;
    }),
    probeSocket(db).then((ok) => { socket(ok ? "good" : "care", ok ? "됨" : "안 됨"); return ok; }),
  ]);
  probe = { internet, https: httpsState, socket: socketOk };

  if (httpsState !== "ok") {
    both("bad", "안 됨");
    say.textContent = !internet
      ? "이 기기가 인터넷에 연결되지 않았어요. 와이파이를 확인해 주세요."
      : {
          blocked: "인터넷은 되는데 Firebase만 안 열려요. 학교망이 막고 있을 가능성이 커요. 휴대폰 데이터로 바꿔서 열리면 학교망 때문이 맞아요.",
          rules: "Firebase에는 닿았어요. 데이터베이스 규칙을 아직 안 붙여 넣은 것 같아요.",
          address: "Firebase에는 닿았는데 이 주소의 데이터베이스가 없어요. 주소를 다시 확인해 주세요.",
          error: "Firebase에는 닿았는데 서버가 오류를 보냈어요. 잠시 뒤 다시 해 주세요.",
        }[httpsState];
    again();
    return;
  }

  const connected = await connect(db, socketOk);
  both(connected ? "good" : "bad", connected ? "됨" : "안 됨");
  if (!connected) {
    say.textContent = "주소는 열리는데 계속 이어져 있지 못해요. 학교망이 실시간 연결을 막고 있을 가능성이 커요.";
    again();
    return;
  }
  say.textContent = socketOk
    ? "이 기기는 Firebase에 잘 닿아요. 이제 다른 기기와 이어 봐요."
    : "실시간 통로는 막혔지만 느린 통로로 이어졌어요. 얼마나 늦는지 다른 기기와 재 봐요.";
  next.append(enterForm(db));
}

function enterForm(db: string): HTMLElement {
  const kinds = KINDS.map((name) => {
    const b = button(name, "", () => {
      kind = name;
      kinds.forEach((k) => k.setAttribute("aria-pressed", String(k === b)));
    });
    b.setAttribute("aria-pressed", String(name === kind));
    return b;
  });
  const error = el("p", { className: "bad" });
  error.setAttribute("role", "alert");
  const code = el("input", { id: "room", className: "code", inputMode: "numeric", maxLength: 4, autocomplete: "off", value: entry.room ?? "" });

  const enter = async (open: (events: RoomEvents) => Promise<Room>) => {
    error.textContent = "";
    buttons.forEach((b) => (b.disabled = true));
    const screen = roomScreen(db);
    try {
      screen.show(await open(screen.events));
    } catch (e) {
      const reason = e instanceof Error ? e.message : "";
      error.textContent = reason === "empty" ? "그 번호의 방이 없어요. 번호를 다시 봐 주세요."
        : reason === "full" ? `방이 꽉 찼어요. 한 방에 ${MAX_DEVICES}대까지 들어와요.`
        : "방에 들어가지 못했어요. 데이터베이스 규칙을 붙여 넣었는지 확인해 주세요.";
      buttons.forEach((b) => (b.disabled = false));
    }
  };
  const join = button("들어가기", entry.room ? "main" : "", () => {
    if (/^\d{4}$/.test(code.value)) void enter((events) => Room.join(code.value, kind, events));
    else error.textContent = "방 번호 네 자리를 넣어 주세요.";
  });
  const create = button("새 방 만들기", entry.room ? "" : "main", () => void enter((events) => Room.create(kind, events)));
  const buttons = [join, create];
  code.onkeydown = (e) => { if (e.key === "Enter") join.click(); };

  return el("div", {},
    el("h2", {}, "이 기기는 무엇인가요?"),
    el("div", { className: "row" }, ...kinds),
    el("h2", {}, entry.room ? "방에 들어가기" : "방 만들기 또는 들어가기"),
    !entry.room && el("p", {}, "첫 번째 기기에서 방을 만들고, 다른 기기는 번호나 QR로 들어와요."),
    !entry.room && create,
    el("label", { htmlFor: "room" }, "방 번호"),
    el("div", { className: "row" }, code, join),
    error,
  );
}

function drawQr(text: string): HTMLCanvasElement {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const scale = 6;
  const canvas = el("canvas", { width: (count + 8) * scale, height: (count + 8) * scale });
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "방에 들어오는 QR 코드");
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#000";
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      if (qr.isDark(y, x)) g.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
    }
  }
  return canvas;
}

function roomScreen(db: string) {
  let room: Room;
  let devices: Device[] = [];
  let results = new Map<string, Result>();
  let running = false;
  const lanes = new Map<string, { row: HTMLElement; bar: HTMLElement }>();
  const names = new Map<string, string>(); // 나간 기기의 결과에도 이름을 보인다

  const track = el("ul", { className: "track" });
  const status = el("p", { className: "say" });
  status.setAttribute("role", "status");
  const poke = button("콕!", "big", () => room.poke());
  const start = button("15초 재기", "main big", () => {
    start.disabled = true;
    room.start().catch(() => {
      status.textContent = "시작 신호를 보내지 못했어요. 다시 눌러 주세요.";
      refresh();
    });
  });
  const report = el("section");

  const refresh = () => {
    start.disabled = running || devices.length < 2;
    if (!running && results.size === 0) {
      status.textContent = devices.length < 2 ? "다른 기기를 기다리고 있어요." : `${devices.length}대가 서로 이어졌어요!`;
    }
  };

  const events: RoomEvents = {
    devices(list) {
      devices = list;
      lanes.clear();
      track.replaceChildren(...list.map((d) => {
        names.set(d.id, d.name);
        const bar = el("i");
        const row = el("li", {}, bar, el("span", {}, d.me ? `${d.name} (이 기기)` : d.name));
        lanes.set(d.id, { row, bar });
        return row;
      }));
      refresh();
    },
    poke(id) {
      const row = lanes.get(id)?.row;
      if (!row) return;
      row.classList.add("hit");
      setTimeout(() => row.classList.remove("hit"), 350);
    },
    start() {
      running = true;
      results = new Map();
      report.replaceChildren();
      status.textContent = "재는 중이에요. 화면을 끄거나 다른 앱으로 가지 마세요.";
      refresh();
    },
    progress(id, ratio) {
      const bar = lanes.get(id)?.bar;
      if (bar) bar.style.transform = `scaleX(${ratio})`;
    },
    results(map) {
      results = map;
      if (map.size) report.replaceChildren(...reportView(map, names));
    },
    finished(ok) {
      running = false;
      status.textContent = ok ? "다 쟀어요." : "다른 기기의 소식을 하나도 못 받았어요. 모두 이 화면을 켠 채로 다시 재 주세요.";
      refresh();
    },
    online(connected) {
      if (!connected) status.textContent = "연결이 끊겼어요. 다시 잇는 중이에요.";
      else refresh();
    },
  };

  return {
    events,
    show(opened: Room) {
      room = opened;
      main.replaceChildren(
        el("div", { className: "invite" },
          drawQr(inviteLink(db, room.code)),
          el("div", {}, el("p", {}, "방 번호"), el("div", { className: "number" }, room.code), el("p", {}, "다른 기기로 QR을 찍어 들어오세요.")),
        ),
        status,
        track,
        el("div", { className: "pair" }, poke, start),
        el("p", { className: "note" }, "콕!을 누르면 모든 기기에서 내 줄이 노랗게 반짝여요. 15초 재기는 한 기기에서만 누르면 돼요."),
        report,
      );
    },
  };
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)}초`;

const RACE_WORDS: Record<Level, string> = {
  good: "100m와 수영: 함께 할 수 있어요.",
  care: "100m와 수영: 할 수는 있지만 친구 선수가 가끔 끊겨 보일 수 있어요.",
  bad: "100m와 수영: 이대로는 많이 끊겨요. 한 기기 방식을 준비하는 게 좋아요.",
};
const DUEL_WORDS: Record<Level, string> = {
  good: "펜싱과 태권도: 실시간 대결도 해 볼 만해요.",
  care: "펜싱과 태권도: 실시간은 아슬아슬해요. 만들 때 다시 재 봐요.",
  bad: "펜싱과 태권도: 동시에 고르고 공개하는 방식이 좋아요.",
};

function reportView(results: Map<string, Result>, names: Map<string, string>): HTMLElement[] {
  const rows = [...results].map(([id, r]) => ({ name: names.get(id) ?? "나간 기기", r }));
  rows.sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }));
  const race = worst(rows.map(({ r }) => raceLevel(r)));
  const duel = worst(rows.map(({ r }) => duelLevel(r)));
  const hidden = rows.some(({ r }) => r.hidden);
  const slowPath = rows.some(({ r }) => !r.ws);
  const warning = hidden ? "재는 동안 화면이 꺼진 기기가 있어요. 다시 재 주세요." : "";

  const text = [
    `[학교망 연결 시험] ${new Date().toLocaleString("ko-KR")}`,
    `이 기기: 인터넷 ${probe.internet ? "됨" : "안 됨"}, Firebase 주소 ${probe.https === "ok" ? "됨" : "안 됨"}, 실시간 통로 ${probe.socket ? "됨" : "안 됨"}`,
    ...rows.map(({ name, r }) =>
      `${name}: 보통 ${r.delay}ms, 느릴 때 ${r.slow}ms, 최장 끊김 ${r.gap}ms, 받은 소식 ${r.got}%, ${r.ws ? "실시간 통로" : "느린 통로"}${r.hidden ? ", 화면 꺼짐" : ""}`),
    RACE_WORDS[race], DUEL_WORDS[duel],
    ...(warning ? [warning] : []),
  ].join("\n");

  const copied = el("div");
  const copy = button("결과 복사", "main", async () => {
    try {
      await navigator.clipboard.writeText(text);
      copied.replaceChildren(el("p", { className: "good" }, "복사했어요. 대화창에 붙여 넣어 주세요."));
    } catch {
      const area = el("textarea", { value: text, readOnly: true });
      copied.replaceChildren(el("p", {}, "아래 글을 길게 눌러 복사해 주세요."), area);
      area.select();
    }
  });

  const table = el("table", {},
    el("thead", {}, el("tr", {}, ...["기기", "보통", "느릴 때", "최장 끊김", "받은 소식"].map((t) => el("th", { scope: "col" }, t)))),
    el("tbody", {}, ...rows.map(({ name, r }) =>
      el("tr", {}, el("td", {}, name), el("td", {}, seconds(r.delay)), el("td", {}, seconds(r.slow)), el("td", {}, seconds(r.gap)), el("td", {}, `${r.got}%`)))),
  );

  return [
    el("h2", {}, "결과"),
    ...(warning ? [el("p", { className: "say bad" }, warning)] : []),
    el("p", { className: `say ${race}` }, RACE_WORDS[race]),
    el("p", { className: `say ${duel}` }, DUEL_WORDS[duel]),
    ...(slowPath ? [el("p", { className: "care" }, "실시간 통로가 막혀 느린 통로로 잰 기기가 있어요.")] : []),
    el("div", { className: "scroll" }, table),
    el("p", { className: "note" }, "보통과 느릴 때는 내 움직임이 친구 화면에 닿는 시간이에요. 100번 중 95번은 ‘느릴 때’보다 빨라요."),
    el("div", { className: "row" }, copy),
    copied,
  ];
}
