/* PC판(pc/db_test.go)과 같은 일을 시켜 두 서버가 같은 답을 하는지 본다 */
import { readFileSync } from 'node:fs';
import { Server, at } from '../src/server.ts';
import { pack, secret, unpack } from '../src/meet.ts';
const rules = JSON.parse(readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8')); let bad = 0; const must = (ok: unknown, what: string) => { if (!ok) { bad++; console.log('실패', what); } };
const s = new Server(rules, null, secret), got: { [k: string]: any }[] = [], c = s.join('x', t => got.push(JSON.parse(t))); let n = 0;
const act = (a: string, p: string, d?: unknown) => { c.hear(JSON.stringify({ t: 'd', d: { r: ++n, a, b: { p, d } } })); return got.at(-1)!.d.b.s; }, ok = (want: boolean, a: string, p: string, d?: unknown) => must((act(a, p, d) === 'ok') === want, `${a} ${p} ${JSON.stringify(d)}`);
const now = { '.sv': 'timestamp' }, C = '12345678', K = 'a'.repeat(20), [, boss, school] = s.door().match(/boss=(\w{20})-(\w{12})/)!, make = (pass: string) => ({ [`permit/${C}`]: pass, [`keys/${C}`]: K, [`admin/${C}/${K}/at`]: now, [`classes/${C}/made`]: now, [`classes/${C}/gate`]: { m: 'ask', at: now }, [`classes/${C}/school`]: school }), kid = { n: '별이', l: '0101', ok: false, c: now };
ok(false, 'm', '/', make('b'.repeat(20))); ok(false, 'p', `/classes/${C}/kids/1`, kid); ok(false, 'p', `/halls/${C}/1234/npc`, 1); ok(true, 'm', '/', make(boss)); ok(true, 'p', `/classes/${C}/kids/1`, kid);
ok(false, 'p', `/classes/${C}/kids/2`, { ...kid, n: '일곱글자이름은' }); ok(false, 'p', `/classes/${C}/kids/2`, { ...kid, ok: true }); ok(false, 'p', `/classes/${C}/best/run/1`, { v: 15.2, at: now }); ok(false, 'p', `/classes/${C}/kids/1/ok`, true);
ok(true, 'm', '/', { [`admin/${C}/${K}/at`]: now, [`classes/${C}/kids/1/ok`]: true }); ok(true, 'p', `/classes/${C}/best/run/1`, { v: 15.2, at: now }); ok(false, 'p', `/classes/${C}/best/run/1`, { v: 16.2, at: now }); ok(false, 'p', `/classes/${C}/best/chess/1`, { v: 9, at: now });
for (const p of ['/', '/keys', '/keys/' + C, '/boss', '/admin/' + C, '/classes', '/__proto__', '/constructor']) { ok(false, 'q', p); ok(false, 'g', p); } ok(false, 'p', '/__proto__/x', 1);
ok(true, 'q', '/classes/' + C); ok(true, 'p', `/halls/${C}/1234/npc`, 1); const me = `/halls/${C}/1234/players/abcdefgh`; ok(true, 'o', me, null); ok(true, 'p', me, { n: '별이', l: '010', at: 1, w: false, d: 0 }); c.gone(); must(at(s.root, ['halls', C, '1234', 'players']) === null, '나간 아이가 방에 남음');
const b = new Server(rules, JSON.parse(JSON.stringify(s.kept())), secret); must(at(b.root, ['classes', C, 'best', 'run', '1', 'v']) === 15.2 && at(b.root, ['halls']) === null, '다시 켜도 기록이 남음'); must(b.door() === `#teacher=${C}-${K}`, '다시 켜면 그 반');
const sdp = ['a=ice-ufrag:ab+/', 'a=ice-pwd:' + 'x'.repeat(24), 'a=fingerprint:sha-256 ' + Array(32).fill('AB').join(':'), 'a=setup:actpass', ...Array.from({ length: 12 }, (_, i) => `a=candidate:1 1 udp 21 f33cda41-7190-479f-9fb7-9705dbf8880${i % 10}.local 5000${i % 10} typ host`)].join('\r\n'), t = pack(sdp), u = unpack(t, 'offer')!;
must(t.length + 16 <= 400 && t.includes('.local'), '쪽지 길이 ' + t.length); must(u.sdp!.includes('a=ice-pwd:' + 'x'.repeat(24)) && u.sdp!.includes(Array(32).fill('AB').join(':')), '쪽지를 다시 펼침'); must(unpack(t.replace('|actpass', '|x\r\na=b'), 'offer') === null, '이상한 쪽지는 버림');
console.log(bad ? `실패 ${bad}` : '통과 서버'); process.exit(bad ? 1 : 0);
