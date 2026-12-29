// 만든 프로그램을 실제로 켜서 화면, 실시간 통신, 저장, 다시 켜기를 본다: node smoke.mjs <프로그램>
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const exe = resolve(process.argv[2]), dir = mkdtempSync(join(tmpdir(), 'wadada-')), home = 'http://127.0.0.1:8077', sleep = ms => new Promise(r => setTimeout(r, ms)), must = (ok, what) => { console.log(ok ? '통과' : '실패', what); if (!ok) { kid.kill(); process.exit(1); } };
const start = () => { const k = spawn(exe, { env: { ...process.env, WADADA_DATA: dir, WADADA_PORT: '8077', WADADA_QUIET: '1' }, stdio: ['ignore', 'pipe', 'pipe'] }); k.stdout.on('data', d => process.stdout.write(d)); k.stderr.on('data', d => process.stderr.write(d)); return k; };
const state = async () => { for (let i = 0; i < 60; i++) { try { return await (await fetch(home + '/pc/state')).json(); } catch { await sleep(250); } } return null; };
let kid = start(), s = await state(); must(s, '켜짐, 주소 ' + JSON.stringify(s?.addrs)); must(s.fresh.startsWith('#boss='), '첫 반 만들기 링크');
for (const p of ['/', '/pc', '/pc/pad']) { const r = await fetch(home + p); must(r.ok && /text\/html/.test(r.headers.get('content-type')) && (await r.text()).includes('<script'), '화면 ' + p); }
must((await fetch(home + '/pc/state', { headers: { origin: 'http://evil.example' } })).status === 403, '다른 사이트는 열쇠를 못 봄');
must((await fetch(home + '/pc/state', { headers: { 'x-forwarded-for': '203.0.113.5' } })).status === 403, '터널로 온 손님도 열쇠를 못 봄');
const key = s.fresh.slice(6, 26), ws = new WebSocket('ws://127.0.0.1:8077/.ws?v=5&ns=pc'), wait = {}; let n = 0;
await new Promise((ok, no) => { ws.onerror = no; ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === 'c') ok(); else if (m.d.r) wait[m.d.r](m.d.b); }; });
const ask = (a, b) => new Promise(ok => { wait[++n] = ok; ws.send(JSON.stringify({ t: 'd', d: { r: n, a, b } })); }), now = { '.sv': 'timestamp' }, code = '12345678', k = 'a'.repeat(20);
must((await ask('m', { p: '/', d: { [`permit/${code}`]: key, [`keys/${code}`]: k, [`admin/${code}/${k}/at`]: now, [`classes/${code}/made`]: now, [`classes/${code}/name`]: '3반' } })).s === 'ok', '반 만들기');
must((await ask('g', { p: '/keys' })).s !== 'ok', '열쇠는 아무도 못 읽음'); await sleep(1800); ws.close(); must(existsSync(join(dir, '우리반-기록.json')) && readFileSync(join(dir, '우리반-기록.json'), 'utf8').includes(code), '기록 파일');
const off = new Promise(r => kid.once('exit', r)); kid.kill(); await off; kid = start(); s = await state(); must(s?.classes[0]?.name === '3반', '다시 켜도 반이 있음'); kid.kill(); console.log('모두 통과'); process.exit(0);
