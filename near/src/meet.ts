/* 두 브라우저를 바로 잇는다(WebRTC). 처음 서로를 찾을 때만 파이어베이스의 연결 시험 자리에 짧은 쪽지를 두고, 이어지면 지운다.
   쪽지에는 QR에 든 비밀로 도장을 찍어, QR을 찍지 않은 사람은 끼어들지 못한다 */
const db = () => import.meta.env.PUBLIC_MEET || 'https://wadada-olympic-default-rtdb.asia-southeast1.firebasedatabase.app';
export interface Place { code: string; secret: string }
const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
export const secret = (n: number, from = letters) => { let s = ''; while (s.length < n) { const [b] = crypto.getRandomValues(new Uint8Array(1)); if (b < 256 - 256 % from.length) s += from[b % from.length]; } return s; };
export const readPlace = (s: string): Place | null => { const m = s.match(/[?&]h=(\d{8})-([a-z0-9]{16})(?![a-z0-9])/); return m && { code: m[1], secret: m[2] }; };
const room = (p: Place) => `${db()}/conntest/${p.code.slice(0, 4)}/result`, spot = (p: Place, kind: 'q' | 'a', id: string) => `${room(p)}/${kind}${p.code.slice(4)}${id}.json`;
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/=+$/, '');
async function stamp(p: Place, text: string) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(p.secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return b64(new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(p.code + text)))).slice(0, 16); }
async function leave(p: Place, kind: 'q' | 'a', id: string, sdp: string) { const t = pack(sdp), r = await fetch(spot(p, kind, id), { method: 'PUT', body: JSON.stringify(await stamp(p, kind + id + t) + t) }); if (!r.ok) throw new Error('note ' + r.status); }
const tidy = (p: Place, kind: 'q' | 'a', id: string) => fetch(spot(p, kind, id), { method: 'DELETE' }).catch(() => {});
async function open(p: Place, kind: 'q' | 'a', id: string, v: unknown) { const s = String(v), t = s.slice(16); return await stamp(p, kind + id + t) === s.slice(0, 16) ? unpack(t, kind === 'q' ? 'offer' : 'answer') : null; }

/* 연결 정보에서 꼭 필요한 것만 남긴다: 이름, 암호, 지문, 주소들. 400자 안에 들어야 한다 */
export function pack(sdp: string) {
  const one = (k: string) => sdp.match(new RegExp(`a=${k}:(\\S+)`))?.[1] ?? '', print = sdp.match(/fingerprint:sha-256 ([0-9A-F:]+)/i)![1], spots = [...sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ host/gi)].map(m => m[1] + ' ' + m[2]);
  const v4 = spots.filter(s => !/^[0-9a-f]*:/i.test(s)), out = [one('ice-ufrag'), one('ice-pwd'), b64(new Uint8Array(print.split(':').map(h => parseInt(h, 16)))), one('setup')]; for (const s of [...v4, ...spots.filter(s => !v4.includes(s))]) if ([...out, s].join('|').length < 380) out.push(s); return out.join('|');
}
export function unpack(t: string, type: 'offer' | 'answer'): RTCSessionDescriptionInit | null {
  const [ufrag, pwd, print, setup, ...spots] = t.split('|'); if (![ufrag, pwd, print].every(s => /^[\w+/]+$/.test(s ?? '')) || !/^(actpass|active|passive)$/.test(setup) || !spots.every(s => /^[\w.:-]+ \d{1,5}$/.test(s))) return null;
  const hex = Array.from(atob(print), c => c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase()).join(':');
  return { type, sdp: ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', ...spots.map((s, i) => `a=candidate:${i + 1} 1 udp ${2113937151 - i} ${s} typ host`), 'a=end-of-candidates', 'a=ice-ufrag:' + ufrag, 'a=ice-pwd:' + pwd, 'a=fingerprint:sha-256 ' + hex, 'a=setup:' + setup, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n') };
}
async function describe(pc: RTCPeerConnection, d: RTCSessionDescriptionInit) { await pc.setLocalDescription(d); if (pc.iceGatheringState !== 'complete') await new Promise<void>(ok => { const t = setTimeout(ok, 2000); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; }); return pc.localDescription!.sdp; }
/** 끊긴 채 8초가 지나면 닫는다 */
function guard(pc: RTCPeerConnection, end: () => void) { let t = 0; pc.addEventListener('connectionstatechange', () => { const s = pc.connectionState; clearTimeout(t); if (s === 'failed' || s === 'closed') end(); else if (s === 'disconnected') t = window.setTimeout(end, 8000); }); }

/** no-host 서버 기기가 대답하지 않음, wall 대답은 왔는데 와이파이가 두 기기 사이를 막음, offline 인터넷이 안 됨 */
export type Snag = 'no-host' | 'wall' | 'offline';
/** 손님: 서버 기기를 찾아 통로를 연다 */
export async function call(p: Place): Promise<{ ch: RTCDataChannel; pc: RTCPeerConnection }> {
  const pc = new RTCPeerConnection(), ch = pc.createDataChannel('game'), id = secret(7), wait = (ms: number) => new Promise(r => setTimeout(r, ms)); let snag: Snag = 'offline';
  try {
    const sdp = await describe(pc, await pc.createOffer()); await leave(p, 'q', id, sdp); snag = 'no-host'; let back: RTCSessionDescriptionInit | null = null;
    for (let i = 0; i < 24 && !back; i++) { await wait(i < 10 ? 300 : 700); const v = await (await fetch(spot(p, 'a', id))).json(); if (v) back = await open(p, 'a', id, v); } if (!back) throw 0;
    snag = 'wall'; await pc.setRemoteDescription(back); await new Promise<void>((ok, no) => { const t = setTimeout(no, 12000); ch.onopen = () => { clearTimeout(t); ok(); }; ch.onclose = no; guard(pc, no); }); guard(pc, () => pc.close()); return { ch, pc };
  } catch { pc.close(); throw snag; } finally { void tidy(p, 'q', id); void tidy(p, 'a', id); }
}
/** 서버 기기: 찾아오는 손님을 받는다. 돌려주는 함수를 부르면 듣는 통로를 새로 연다(아이패드는 다른 앱에 다녀오면 통로가 말없이 죽어 있다) */
export function welcome(p: Place, take: (ch: RTCDataChannel, end: (f: () => void) => void) => void, live: (on: boolean) => void) {
  const seen = new Set<string>(), mine = 'q' + p.code.slice(4); let es: EventSource | null = null;
  const answer = async (id: string, v: unknown) => {
    if (seen.has(id)) return; seen.add(id); const offer = await open(p, 'q', id, v); if (!offer) return; const pc = new RTCPeerConnection(), ends: (() => void)[] = []; let over = false; const end = () => { if (over) return; over = true; clearTimeout(t); pc.close(); for (const f of ends) f(); }, t = setTimeout(end, 20000);
    guard(pc, end); pc.ondatachannel = e => { const ch = e.channel; ch.onclose = end; const go = () => { clearTimeout(t); take(ch, f => ends.push(f)); }; if (ch.readyState === 'open') go(); else ch.onopen = go; };
    try { await pc.setRemoteDescription(offer); await leave(p, 'a', id, await describe(pc, await pc.createAnswer())); } catch { end(); }
  };
  const news = (e: MessageEvent) => { const { path, data } = JSON.parse(e.data) as { path: string; data: unknown }, all = path === '/' ? Object.entries(data ?? {}) : [[path.slice(1), data] as const]; for (const [k, v] of all) if (k.startsWith(mine) && typeof v === 'string') void answer(k.slice(5), v); };
  const listen = () => { es?.close(); const e = es = new EventSource(room(p) + '.json'); e.onopen = () => live(true); e.onerror = () => { live(false); if (e.readyState === 2) setTimeout(() => { if (es === e) listen(); }, 3000); }; e.addEventListener('put', news as EventListener); e.addEventListener('patch', news as EventListener); };
  listen(); return listen;
}
