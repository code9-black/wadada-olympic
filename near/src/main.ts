/* 설치 없이 웨일북이나 노트북의 브라우저가 서버를 맡는 판. 서버 기기는 이 창을 열어 두고, 친구들은 QR로 들어온다.
   게임 코드는 game/ 그대로다. 게임이 여는 실시간 통로(WebSocket)만 이 파일이 바꿔 준다 */
import rules from '../../database.rules.json';
import font from '../../game/src/jua-lite.woff2';
import { call, readPlace, secret, welcome, type Place, type Snag } from './meet.ts';
import { Server, type Client, type Json } from './server.ts';

/* 공개판과 같은 주소에 있으므로 저장 칸을 나눈다. 공개판의 반과 기록은 건드리지 않는다 */
const P = Storage.prototype, raw = { get: P.getItem, set: P.setItem, del: P.removeItem }, mine = (k: string) => /^wadada\./.test(k) ? 'near:' + k : k;
P.getItem = function (k) { return raw.get.call(this, mine(k)); }; P.setItem = function (k, v) { raw.set.call(this, mine(k), v); }; P.removeItem = function (k) { raw.del.call(this, mine(k)); };
const HOST = 'near:host', DATA = 'near:data', read = (k: string) => { try { return JSON.parse(raw.get.call(localStorage, k) ?? 'null'); } catch { return null; } };

/* ----- 게임이 여는 통로 ----- */
type Open = (host: string, hear: (t: string) => void, end: () => void) => Promise<Client>;
let road: Open;
class Pipe {
  readyState = 0; onopen: (() => void) | null = null; onmessage: ((e: { data: string }) => void) | null = null; onclose: (() => void) | null = null; onerror: ((e: unknown) => void) | null = null; private far: Client | null = null;
  constructor(url: string) { road(new URL(url).host, t => { if (this.readyState < 2) setTimeout(() => { if (this.readyState === 0) { this.readyState = 1; this.onopen?.(); } if (this.readyState === 1) this.onmessage?.({ data: t }); }); }, () => this.end()).then(c => { if (this.readyState > 1) { c.gone(); return; } this.far = c; if (this.readyState === 0) { this.readyState = 1; this.onopen?.(); } }, () => { this.onerror?.({}); this.end(); }); }
  send(t: string) { this.far?.hear(t); }
  close() { this.end(); }
  private end() { if (this.readyState > 1) return; this.readyState = 3; this.far?.gone(); this.far = null; setTimeout(() => this.onclose?.()); }
}
const play = async () => { (globalThis as { WebSocket: unknown }).WebSocket = Pipe; box.remove(); await import(/* webpackMode: "eager" */ '../../game/src/main.ts'); };

/* ----- 화면 ----- */
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const box = el('div', { className: 'near' }), css = el('style', { textContent: `@font-face{font-family:NearJua;src:url(${font})}.near{position:fixed;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;background:#1d3f97;color:#fff;font:19px/1.55 "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all}.near *{margin:0;max-width:640px}.near h1,.near button{font-family:NearJua,sans-serif;font-weight:400}.near h1{font-size:clamp(30px,6vmin,52px);line-height:1.2}.near button{border:0;border-radius:22px;padding:20px 34px;font-size:26px;background:#d93a2d;color:#fff;cursor:pointer}.near button.calm{background:rgba(255,255,255,.16);font-size:18px;padding:12px 20px}.near button:focus-visible{outline:4px solid #ffd23f}.near b{color:#ffd23f}` });
const show = (title: string, ...kids: (Node | string)[]) => box.replaceChildren(el('h1', {}, title), ...kids), line = (s: string) => el('p', {}, s), press = (s: string, go: () => void, calm = false) => el('button', { type: 'button', className: calm ? 'calm' : '', onclick: go }, s);

/* ----- 서버 기기 ----- */
const APPLE = /iPad|iPhone/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // 아이패드는 자기를 맥이라고 한다
function host(p: Place) {
  raw.set.call(localStorage, HOST, JSON.stringify(p)); void navigator.storage?.persist?.().catch(() => {}); const s = new Server(rules, read(DATA) as Json, secret); let t = 0;
  const keep = () => { t = 0; try { raw.set.call(localStorage, DATA, JSON.stringify(s.kept())); } catch { /* 저장이 막힌 기기 */ } }; s.onKeep = () => { t ||= window.setTimeout(keep, 500); }; keep(); addEventListener('pagehide', keep);
  const again = welcome(p, (ch, end) => { let c: Client | null = null; const off = () => { c?.gone(); c = null; }; end(off); // 통로 하나를 두고 게임이 다시 붙을 때마다 +와 -로 새로 시작한다
    ch.onmessage = e => { const x = String(e.data); if (x === '+') { off(); c = s.join(location.host, y => { try { ch.send(y); } catch { ch.close(); } }); } else if (x === '-') off(); else c?.hear(x); }; }, () => {});
  road = async (h, hear) => s.join(h, hear); addEventListener('beforeunload', e => { if (s.size > 1) e.preventDefault(); }); // 친구들이 들어와 있을 때만 정말 닫을지 묻는다
  const awake = () => void (navigator as { wakeLock?: { request(k: string): Promise<unknown> } }).wakeLock?.request('screen').catch(() => {}); awake(); let left = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); keep(); return; } awake(); if (Date.now() - left > 2000) again(); }); // 아이패드는 화면이 숨은 뒤 말없이 멈추거나 닫히므로 그 전에 남긴다
  history.replaceState(null, '', `${location.pathname}?h=${p.code}-${p.secret}${s.door()}`); void play();
}
function askHost(old: Place | null) {
  const start = () => host(old ?? { code: secret(1, '123456789') + secret(7, '0123456789'), secret: secret(16) });
  show('이 기기가 서버를 맡아요', line('같은 와이파이에 있는 친구들이 QR로 들어와요. 설치할 것은 없어요.'), press(old ? '지난번 반 이어서 열기' : '시작하기', start), line('수업이 끝날 때까지 이 창을 닫거나, 다른 앱으로 바꾸거나, 화면을 끄지 마세요. 별명과 기록은 이 기기에만 남아요.' + (APPLE ? ' 아이패드는 7일 넘게 쓰지 않으면 기록이 지워질 수 있어요.' : '')),
    press('친구들이 안 이어질 때: 연결 돕기', () => void navigator.mediaDevices.getUserMedia({ audio: true }).then(m => { m.getTracks().forEach(x => x.stop()); show('연결 돕기를 켰어요', line('마이크는 바로 껐어요. 소리는 듣지도 보내지도 않아요. 이 허락이 있으면 친구 기기가 이 기기의 주소를 더 잘 찾아요.'), press('시작하기', start)); }, () => show('허락이 없어도 할 수 있어요', press('시작하기', start))), true));
}

/* ----- 친구 기기 ----- */
const WHY: Record<Snag, [string, string]> = { 'no-host': ['서버 기기가 대답하지 않아요', '서버 기기에서 게임 창이 열려 있는지 봐 주세요. 새 QR이면 다시 찍어 주세요.'], wall: ['와이파이가 기기끼리를 막고 있어요', '두 기기가 같은 와이파이인지 봐 주세요. 같은데도 안 되면 서버 기기에서 "연결 돕기"를 눌러 보세요.'], offline: ['인터넷이 끊겼어요', '와이파이를 확인해 주세요.'] };
async function guest(p: Place) {
  show('서버 기기와 잇는 중', line('잠깐만 기다려요.')); let way: Awaited<ReturnType<typeof call>>;
  try { way = await call(p); } catch (e) { const [a, b] = WHY[e as Snag] ?? WHY.offline; show(a, line(b), press('다시 해 보기', () => void guest(p))); return; }
  road = async (_, hear, end) => {
    if (way.ch.readyState !== 'open') way = await call(p); const { ch } = way; let begun = false; // 앞 연결에서 늦게 온 소식은 새 인사가 올 때까지 버린다
    ch.onmessage = e => { const x = String(e.data); if (begun ||= x.startsWith('{"t":"c"')) hear(x); }; ch.onclose = end; way.pc.addEventListener('connectionstatechange', () => { if (way.pc.connectionState === 'closed') end(); }); ch.send('+');
    return { hear: t => { if (ch.readyState === 'open') ch.send(t); else end(); }, gone: () => { ch.onmessage = null; if (ch.readyState === 'open') ch.send('-'); } };
  };
  void play();
}

document.documentElement.lang = 'ko'; document.head.append(css); document.body.append(box);
const place = readPlace(location.search), own = read(HOST) as Place | null;
if (!('RTCPeerConnection' in window) || !crypto.subtle) show('이 브라우저에서는 할 수 없어요', line('웨일, 크롬, 사파리의 새 판으로 열어 주세요.')); else if (!place) askHost(own); else if (own && own.code === place.code) host(own); else void guest(place);
