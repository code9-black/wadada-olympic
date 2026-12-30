// 엔진끼리 바로 이어지는지, 어떤 주소 쪽지를 내놓는지 본다. 화면 없이 연결만: node ice.mjs
import http from 'node:http'; import { chromium, webkit } from 'playwright';
const s = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<p>x'); }).listen(8095), W = await webkit.launch(), C = await chromium.launch(), sleep = ms => new Promise(r => setTimeout(r, ms));
const tab = async b => { const p = await (await b.newContext()).newPage(); await p.goto('http://127.0.0.1:8095/'); return p; };
const side = (p, offer, o) => p.evaluate(async ([offer, o]) => {
  let cap = ''; if (o.mic) cap = await Promise.race([navigator.mediaDevices.getUserMedia({ audio: true }).then(m => { window.m = m; return 'mic ok'; }, e => 'mic ' + e.name), new Promise(r => setTimeout(r, 3000, 'mic 대답 없음'))]);
  const c = window.c = new RTCPeerConnection(o.stun ? { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] } : {}); window.up = false; const take = h => { h.onopen = () => { window.up = true; }; }; if (offer) { c.ondatachannel = e => take(e.channel); await c.setRemoteDescription(offer); } else take(window.h = c.createDataChannel('x'));
  await c.setLocalDescription(offer ? await c.createAnswer() : await c.createOffer()); const t = performance.now(); await new Promise(r => { if (c.iceGatheringState === 'complete') r(); c.onicegatheringstatechange = () => c.iceGatheringState === 'complete' && r(); setTimeout(r, 4000); }); return { cap, ms: Math.round(performance.now() - t), d: { type: c.localDescription.type, sdp: c.localDescription.sdp } };
}, [offer, o]);
const cand = d => (d.sdp.match(/a=candidate.*/g) ?? []).map(x => x.replace(/^a=candidate:\S+ /, '').replace(/ generation.*/, '')).join(' | ') || '주소 없음';
for (const [name, a, b, o] of [['크롬→크롬', C, C, {}], ['크롬→사파리', C, W, {}], ['사파리→사파리', W, W, {}], ['크롬→사파리 마이크', C, W, { mic: true }], ['크롬→사파리 STUN', C, W, { stun: true }]]) {
  const g = await tab(a), h = await tab(b), q = await side(g, null, { ...o, mic: false }), r = await side(h, q.d, o); await g.evaluate(d => c.setRemoteDescription(d), r.d); let up = false; for (let i = 0; i < 24 && !up; i++) { await sleep(250); up = await g.evaluate(() => up); }
  console.log(`${up ? '이어짐' : '막힘  '} ${name} ${r.cap}\n   손님 ${q.ms}ms ${cand(q.d)}\n   서버 ${r.ms}ms ${cand(r.d)}`); await g.close(); await h.close();
}
await W.close(); await C.close(); s.close(); process.exit(0);
