import qrcode from "qrcode-generator";
import { findDatabaseUrl, inviteLink, readEntry } from "./address";
import { type Child, button, el } from "./dom";
import { type Level, type Result, duelLevel, raceLevel, worst } from "./measure";
import { type Probe, probeHttps, probeInternet, probeSocket } from "./probe";
import { type Device, MAX_DEVICES, Room, type RoomEvents, connect } from "./room";
import { drawTrack } from "./scene";
import { CSS } from "./style";
import regular from "./regular.woff2";
import bold from "./bold.woff2";
// 이 글꼴에는 지금 화면에 쓰는 글자만 들어 있다. 새 글자는 기본 글꼴로 보인다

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
const picture = el("canvas");
picture.setAttribute("aria-hidden", "true");
const side = el("div", { className: "side" });
const main = el("main");
document.body.append(el("div", { className: "page" }, el("aside", {}, el("div", { className: "stick" }, picture, side)), main));
new ResizeObserver(() => drawTrack(picture)).observe(picture);
for (const [url, weight] of [[regular, "400"], [bold, "700"]]) {
  // 글꼴을 못 불러와도 기기의 기본 글꼴로 그대로 쓸 수 있다
  new FontFace("Wadada", `url(${url})`, { weight }).load().then((font) => document.fonts.add(font)).catch(() => undefined);
}

const entry = readEntry();
let probe: Probe;
let kind = guessKind();

const part = (...children: Child[]) => el("section", {}, ...children);

/** 왼쪽(폰에서는 위쪽)의 트랙 색 판에 들어갈 내용 */
const showSide = (...children: Child[]) =>
  side.replaceChildren(el("p", { className: "name" }, "와다다 올림픽"), el("div", {}, ...children.filter((c): c is Node | string => !!c)));

function errorLine() {
  const line = el("p", { className: "error" });
  line.setAttribute("role", "alert");
  return line;
}

function askAddress() {
  const input = el("input", { id: "db", placeholder: "https://…firebasedatabase.app", autocomplete: "off", spellcheck: false });
  const error = errorLine();
  const go = () => {
    const db = findDatabaseUrl(input.value.trim());
    if (db) void checkDevice(db);
    else error.textContent = "주소를 찾지 못했어요. firebasedatabase.app으로 끝나는 주소를 붙여 넣어 주세요.";
  };
  input.onkeydown = (e) => { if (e.key === "Enter") go(); };
  showSide(el("h1", {}, "게임 서버 주소를 넣어 주세요"), el("p", { className: "lead" }, "Firebase 데이터베이스 주소예요. 이 기기에서 한 번만 넣으면 돼요."));
  main.replaceChildren(part(
    el("h2", {}, el("label", { htmlFor: "db" }, "주소")),
    el("div", { className: "gap" }, input), error,
    el("div", { className: "row gap2" }, button("확인하기", "main", go)),
  ));
}

async function checkDevice(db: string) {
  const list = el("ul", { className: "checks" });
  const line = (text: string) => {
    const mark = el("span", { className: "mark" });
    const state = el("span", {}, text);
    list.append(el("li", {}, mark, state));
    return (level: Level, word = "") => {
      mark.className = `mark ${level}`;
      mark.textContent = level === "good" ? "✓" : "!";
      state.textContent = word || text;
    };
  };
  const say = el("p", { className: "state" }, "이 기기를 살펴보고 있어요");
  say.setAttribute("role", "status");
  const next = el("div", { className: "row" });
  showSide(
    el("h1", {}, entry.room ? "선생님 방에 들어가요" : "우리 학교에서 함께 달릴 수 있을까요?"),
    el("p", { className: "lead" }, entry.room
      ? "쓰는 기기를 고르고 들어가기를 누르면 돼요."
      : "기기 두 대를 잇고 15초만 재면 바로 알 수 있어요."),
  );
  main.replaceChildren(part(say, list, next));
  const again = () => {
    next.className = "row gap2";
    next.append(button("다시 확인하기", "main", () => location.reload()));
  };

  const net = line("인터넷 연결");
  const https = line("게임 서버 찾기");
  const socket = line("실시간 연결");
  const both = line("게임 서버 접속");

  const [internet, httpsState, socketOk] = await Promise.all([
    probeInternet().then((ok) => { ok ? net("good") : net("bad", "인터넷 연결 안 됨"); return ok; }),
    probeHttps(db).then((s) => { s === "ok" ? https("good") : https("bad", "게임 서버를 못 찾음"); return s; }),
    probeSocket(db).then((ok) => { ok ? socket("good") : socket("care", "실시간 연결 막힘"); return ok; }),
  ]);
  probe = { internet, https: httpsState, socket: socketOk };

  if (httpsState !== "ok") {
    both("bad", "게임 서버 접속 안 됨");
    say.classList.add("bad");
    say.textContent = !internet
      ? "이 기기가 인터넷에 연결되지 않았어요. 와이파이를 확인해 주세요."
      : {
          blocked: "인터넷은 되는데 게임 서버만 안 열려요. 학교 인터넷이 막고 있을 가능성이 커요. 휴대폰 데이터로 바꿔서 열리면 학교 인터넷 때문이 맞아요.",
          rules: "게임 서버에는 닿았는데 들어갈 수 없어요. Firebase의 규칙을 확인해야 해요.",
          address: "게임 서버에는 닿았는데 주소가 맞지 않아요. 데이터베이스 주소를 확인해야 해요.",
          error: "게임 서버가 잠시 답하지 못했어요. 조금 뒤에 다시 확인해 주세요.",
        }[httpsState];
    again();
    return;
  }

  const connected = await connect(db, socketOk);
  if (!connected) {
    both("bad", "게임 서버 접속 안 됨");
    say.classList.add("bad");
    say.textContent = "게임 서버를 찾았는데 연결이 이어지지 않아요. 학교 인터넷이 실시간 연결을 막고 있을 가능성이 커요.";
    again();
    return;
  }
  both("good");
  if (!socketOk) say.classList.add("care");
  say.textContent = socketOk
    ? "이 기기는 준비됐어요"
    : "실시간 연결은 막혔지만 조금 느린 방법으로 이어졌어요. 얼마나 느린지 재 봐요.";
  main.append(...enterForm(db));
}

function enterForm(db: string): HTMLElement[] {
  const kinds = KINDS.map((name) => {
    const b = button(name, "", () => {
      kind = name;
      kinds.forEach((k) => k.setAttribute("aria-pressed", String(k === b)));
    });
    b.setAttribute("aria-pressed", String(name === kind));
    return b;
  });
  const error = errorLine();
  const code = el("input", { id: "room", className: "code", inputMode: "numeric", maxLength: 4, autocomplete: "off", placeholder: "0000", value: entry.room ?? "" });

  const enter = async (host: boolean, open: (events: RoomEvents) => Promise<Room>) => {
    error.textContent = "";
    buttons.forEach((b) => (b.disabled = true));
    const screen = roomScreen(db, host);
    try {
      screen.show(await open(screen.events));
    } catch (e) {
      const reason = e instanceof Error ? e.message : "";
      error.textContent = reason === "empty" ? "그 번호의 방이 없어요. 방 번호를 다시 봐 주세요."
        : reason === "full" ? `방이 꽉 찼어요. 한 방에 ${MAX_DEVICES}대까지 들어올 수 있어요.`
        : "방에 들어가지 못했어요. 잠시 뒤 다시 눌러 주세요.";
      buttons.forEach((b) => (b.disabled = false));
    }
  };
  const join = button("들어가기", entry.room ? "main" : "", () => {
    if (/^\d{4}$/.test(code.value)) void enter(false, (events) => Room.join(code.value, kind, events));
    else error.textContent = "방 번호 네 자리를 넣어 주세요.";
  });
  const create = button("방 만들기", "main big wide", () => void enter(true, (events) => Room.create(kind, events)));
  const buttons = [join, create];
  code.onkeydown = (e) => { if (e.key === "Enter") join.click(); };

  const pick = part(el("h2", {}, "지금 쓰는 기기"), el("div", { className: "pick gap" }, ...kinds));
  const codeRow = el("div", { className: "row gap" }, code, join);
  const byCode = (title: string, note: string) =>
    part(el("h2", {}, el("label", { htmlFor: "room" }, title)), codeRow, error, note && el("p", { className: "note" }, note));
  return entry.room
    ? [pick, byCode("방 번호", "")]
    : [
        pick,
        part(create, el("p", { className: "note" }, "첫 번째 기기에서 눌러 주세요. 다른 기기가 들어올 번호와 QR이 나와요.")),
        byCode("이미 만든 방에 들어가기", "두 번째 기기부터는 번호를 넣거나 카메라로 QR을 찍어 주세요."),
      ];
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

const COLORS = ["#ffd84d", "#ffffff", "#15171c", "#8fd3ff", "#ffb3c7", "#a8e6b0", "#d9c2ff", "#5a2a1c"];
const onDark = (n: number) => n % 8 === 2 || n % 8 === 7;

function roomScreen(db: string, host: boolean) {
  let room: Room;
  let devices: Device[] = [];
  let results = new Map<string, Result>();
  let running = false;
  const lanes = new Map<string, { row: HTMLElement; bar: HTMLElement; ratio: number }>();
  const names = new Map<string, string>(); // 나간 기기의 결과에도 이름을 보인다

  const track = el("ul", { className: "lanes" });
  const status = el("p", { className: "state" });
  status.setAttribute("role", "status");
  const poke = button("손 흔들기", "big", () => room.poke());
  const start = button("15초 재기", "main big", () => {
    start.disabled = true;
    room.start().catch(() => {
      status.textContent = "시작 신호를 보내지 못했어요. 다시 눌러 주세요.";
      start.disabled = false;
    });
  });
  const report = el("section");

  const move = (id: string, ratio: number) => {
    const lane = lanes.get(id);
    if (!lane) return;
    lane.ratio = ratio;
    lane.bar.style.width = `calc(44px + (100% - 44px) * ${ratio})`;
  };

  const refresh = () => {
    start.disabled = running || devices.length < 2;
    if (!running && results.size === 0) {
      status.textContent = devices.length < 2 ? "다른 기기를 기다리고 있어요" : `기기 ${devices.length}대가 이어졌어요`;
    }
  };

  const events: RoomEvents = {
    devices(list) {
      devices = list;
      const old = new Map(lanes);
      lanes.clear();
      track.replaceChildren(...list.map((d, n) => {
        names.set(d.id, d.name);
        const dot = el("b", {}, String(n + 1));
        dot.style.background = COLORS[n % 8];
        dot.style.color = onDark(n) ? "#fff" : "#15171c";
        const bar = el("i", {}, dot);
        const row = el("li", {}, el("div", { className: "who" }, d.name.replace(/^\d+번 /, ""), d.me && el("small", {}, "이 기기")), el("div", { className: "run" }, bar));
        lanes.set(d.id, { row, bar, ratio: 0 });
        move(d.id, old.get(d.id)?.ratio ?? 0);
        return row;
      }));
      refresh();
    },
    poke(id) {
      const lane = lanes.get(id);
      if (!lane) return;
      lane.row.classList.add("hit");
      setTimeout(() => lane.row.classList.remove("hit"), 900);
    },
    start() {
      running = true;
      results = new Map();
      report.replaceChildren();
      lanes.forEach((_, id) => move(id, 0));
      status.textContent = "재는 중이에요. 화면을 켜 두세요";
      refresh();
    },
    progress: move,
    results(map) {
      results = map;
      if (map.size) report.replaceChildren(...reportView(map, names));
    },
    finished(ok) {
      running = false;
      start.textContent = "다시 재기";
      status.textContent = ok ? "다 쟀어요" : "다른 기기와 이어지지 않았어요. 모두 화면을 켜고 다시 재 주세요";
      refresh();
    },
    online(connected) {
      if (!connected) status.textContent = "연결이 끊겼어요. 다시 잇고 있어요";
      else if (!running) refresh();
    },
  };

  return {
    events,
    show(opened: Room) {
      room = opened;
      document.body.classList.toggle("guest", !host);
      showSide(el("div", { className: "invite" },
        el("div", {}, el("h2", {}, "방 번호"), el("p", { className: "number" }, room.code),
          host && el("p", { className: "lead" }, "다른 기기 카메라로 QR을 찍으면 이 방으로 들어와요.")),
        el("div", {}, drawQr(inviteLink(db, room.code))),
      ));
      main.replaceChildren(
        part(status, track, el("div", { className: "acts" }, start, poke),
          el("p", { className: "note" }, "손 흔들기를 누르면 모든 기기에서 내 번호가 뛰어올라요. 15초 재기는 한 기기에서만 눌러 주세요.")),
        report,
      );
      scrollTo(0, 0);
    },
  };
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)}초`;

const RACE_WORDS: Record<Level, string> = {
  good: "함께 할 수 있어요",
  care: "할 수 있지만 가끔 끊겨 보여요",
  bad: "많이 끊겨요. 한 기기로 차례차례 하는 방식이 좋아요",
};
const DUEL_WORDS: Record<Level, string> = {
  good: "실시간으로 겨뤄 볼 만해요",
  care: "실시간으로는 아슬아슬해요",
  bad: "동작을 고르고 함께 공개하는 방식이 좋아요",
};

function reportView(results: Map<string, Result>, names: Map<string, string>): Node[] {
  const rows = [...results].map(([id, r]) => ({ name: names.get(id) ?? "나간 기기", r }));
  rows.sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }));
  const race = worst(rows.map(({ r }) => raceLevel(r)));
  const duel = worst(rows.map(({ r }) => duelLevel(r)));
  const hidden = rows.some(({ r }) => r.hidden);
  const slowPath = rows.some(({ r }) => !r.ws);
  const warning = hidden ? "재는 동안 화면이 꺼진 기기가 있어요. 다시 재 주세요." : "";

  const text = [
    `[학교망 연결 시험] ${new Date().toLocaleString("ko-KR")}`,
    `이 기기: 인터넷 ${probe.internet ? "됨" : "안 됨"}, 게임 서버 ${probe.https === "ok" ? "됨" : "안 됨"}, 실시간 연결 ${probe.socket ? "됨" : "안 됨"}`,
    ...rows.map(({ name, r }) =>
      `${name}: 보통 ${r.delay}ms, 느릴 때 ${r.slow}ms, 최장 끊김 ${r.gap}ms, 전달 ${r.got}%, ${r.ws ? "실시간 연결" : "느린 방법"}${r.hidden ? ", 화면 꺼짐" : ""}`),
    `100m와 수영: ${RACE_WORDS[race]}`,
    `펜싱과 태권도: ${DUEL_WORDS[duel]}`,
    ...(warning ? [warning] : []),
  ].join("\n");

  const copied = el("div");
  copied.setAttribute("role", "status");
  const copy = button("결과 복사", "main", async () => {
    try {
      await navigator.clipboard.writeText(text);
      copied.replaceChildren(el("p", { className: "gap good" }, "복사했어요. Claude 대화창에 붙여 넣어 주세요."));
    } catch {
      const area = el("textarea", { value: text, readOnly: true });
      copied.replaceChildren(el("p", { className: "gap" }, "아래 글을 길게 눌러 복사해 주세요."), area);
      area.select();
    }
  });

  const verdict = (level: Level, title: string, words: string) => el("div", {}, title, el("strong", { className: level }, words));
  const table = el("table", {},
    el("thead", {}, el("tr", {}, ...["기기", "보통", "느릴 때", "가장 긴 끊김", "전달"].map((t) => el("th", { scope: "col" }, t)))),
    el("tbody", {}, ...rows.map(({ name, r }) =>
      el("tr", {}, el("td", {}, name), el("td", {}, seconds(r.delay)), el("td", {}, seconds(r.slow)), el("td", {}, seconds(r.gap)), el("td", {}, `${r.got}%`)))),
  );

  return [
    el("p", { className: "state" }, "우리 학교 결과"),
    ...(warning ? [el("p", { className: "error" }, warning)] : []),
    el("div", { className: "verdicts" }, verdict(race, "100m, 수영", RACE_WORDS[race]), verdict(duel, "펜싱, 태권도", DUEL_WORDS[duel])),
    ...(slowPath ? [el("p", { className: "note" }, "실시간 연결이 막혀 느린 방법으로 잰 기기가 있어요.")] : []),
    el("div", { className: "scroll" }, table),
    el("p", { className: "note" }, "보통과 느릴 때는 내 움직임이 친구 화면에 보일 때까지 걸린 시간이에요."),
    el("div", { className: "row gap2" }, copy),
    copied,
  ];
}

if (entry.db) void checkDevice(entry.db);
else askAddress();
