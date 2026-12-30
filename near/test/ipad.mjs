// 사파리와 같은 엔진(WebKit)이 서버를 맡고, WebKit과 크롬 손님이 들어온다: node ipad.mjs <주소>
import { chromium, webkit } from 'playwright'; import { mkdirSync } from 'node:fs';
const U = process.argv[2], sleep = ms => new Promise(r => setTimeout(r, ms)), W = await webkit.launch(), W2 = await webkit.launch(), C = await chromium.launch(), out = 'shots/'; mkdirSync(out, { recursive: true }); let bad = 0; const must = (ok, s) => { console.log(ok ? '통과' : '실패', s); if (!ok) bad++; };
const page = async (b, name) => { const p = await (await b.newContext({ viewport: { width: 1180, height: 820 } })).newPage(); p.on('dialog', d => d.accept().catch(() => {})); p.on('pageerror', e => must(false, name + ' 오류 ' + e)); return p; };
const h = await page(W, '서버'); await h.goto(U); must(await h.evaluate(() => 'RTCPeerConnection' in window && 'wakeLock' in navigator), 'WebRTC와 화면 켜 두기가 있음'); await h.click('.near button'); await sleep(2500); await h.mouse.click(900, 200); await sleep(1500); await h.screenshot({ path: out + 'host.png' });
const url = h.url().split('#')[0], code = await h.evaluate(() => Object.keys(JSON.parse(localStorage['near:data']).classes ?? {})[0]); must(code, '사파리에서 반 만들기');
const join = async (b, name) => { const p = await page(b, name), t = Date.now(); await p.goto(url + '#class=' + code); const ok = await p.waitForSelector('.near', { state: 'detached', timeout: 25000 }).then(() => true, () => false); must(ok, `${name} 이어짐 ${Date.now() - t}ms ${ok ? '' : await p.textContent('.near')}`); await sleep(1200); await p.screenshot({ path: `${out}${name}.png` }); return p; };
await Promise.all([join(W2, 'webkit-guest'), join(C, 'chrome-guest')]);
// 다른 앱에 다녀온 흉내: 듣는 통로를 새로 연 뒤에도 새 손님이 들어온다
const flip = on => h.evaluate(on => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => on }); document.dispatchEvent(new Event('visibilitychange')); }, on); await flip(true); await sleep(2500); await flip(false); await join(C, 'late-guest');
await Promise.all([W, W2, C].map(b => b.close())); console.log(bad ? '실패 ' + bad : '모두 통과'); process.exit(bad ? 1 : 0);
