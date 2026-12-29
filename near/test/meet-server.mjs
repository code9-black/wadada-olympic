// 시험용 만남 자리: 파이어베이스의 PUT, GET, DELETE, 실시간 듣기 흉내. 글자 수 제한도 같다. 판 화면도 함께 보낸다: node meet-server.mjs <포트> <dist>
import http from 'node:http'; import { readFileSync } from 'node:fs';
const [, , port, dist] = process.argv, data = {}, ears = new Set(); let notes = 0;
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), m = u.pathname.match(/^\/conntest\/(\d{4})\/result(?:\/([^/]{1,12}))?\.json$/); r.setHeader('access-control-allow-origin', '*'); r.setHeader('access-control-allow-methods', 'GET,PUT,DELETE');
  if (u.pathname === '/count') return r.end(JSON.stringify({ notes, left: Object.values(data).flatMap(Object.keys).length, ears: ears.size }));
  if (!m) { try { const f = u.pathname === '/' ? '/index.html' : u.pathname; r.setHeader('content-type', f.endsWith('.html') ? 'text/html' : 'audio/mpeg'); return r.end(readFileSync(dist + f)); } catch { r.statusCode = 404; return r.end(); } }
  if (q.method === 'OPTIONS') return r.end(); const [, room, id] = m, box = data[room] ??= {}, tell = v => { for (const e of ears) if (e.room === room) e.r.write(`event: put\ndata: ${JSON.stringify({ path: '/' + id, data: v })}\n\n`); };
  if (q.method === 'GET' && !id) { r.setHeader('content-type', 'text/event-stream'); r.write(`event: put\ndata: ${JSON.stringify({ path: '/', data: Object.keys(box).length ? box : null })}\n\n`); const e = { room, r }; ears.add(e); q.on('close', () => ears.delete(e)); return; }
  if (q.method === 'GET') return r.end(JSON.stringify(box[id] ?? null)); if (q.method === 'DELETE') { delete box[id]; tell(null); return r.end('null'); }
  let b = ''; q.on('data', d => b += d).on('end', () => { const v = JSON.parse(b); if (typeof v !== 'string' || v.length > 400) { r.statusCode = 401; return r.end('{}'); } notes++; box[id] = v; tell(v); r.end(b); });
}).listen(+port);
