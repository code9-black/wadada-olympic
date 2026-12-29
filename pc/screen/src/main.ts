/* 선생님 PC에서 켜면 처음 나오는 화면. 패드가 닿는지 1분 안에 보고, 반을 연다 */
import qrcode from 'qrcode-generator';
import { dress, el } from './dom.ts';
import { pad } from './pad.ts';

interface State { addrs: { ip: string; name: string }[]; port: number; pads: { n: number; ms: number; here: boolean }[]; classes: { name: string; code: string; kids: number; link: string }[]; fresh: string; playing: number; version: string }
const SLOW = 150; // 이보다 느리면 달리기가 끊겨 보인다

function desk() {
  const title = el('h2', {}, '패드 카메라로 찍어 보세요'), hole = el('div', { className: 'qr' }), addr = el('div', { className: 'addr' }), other = el('button', { className: 'other', type: 'button', hidden: true }), big = el('div', { className: 'big' }), sub = el('p', { className: 'sub' }), go = el('div', { className: 'go' });
  const post = (what: string) => void fetch('/pc/' + what, { method: 'POST' }).catch(() => {}), fire = el('button', { type: 'button', onclick: () => post('firewall') }, '윈도우 허용 화면 열기'), swap = el('li', { hidden: true }, '왼쪽의 "다른 주소로 바꾸기"를 누르고 QR을 다시 찍어요.'), version = el('span');
  const help = el('details', {}, el('summary', {}, '패드에서 화면이 안 열리면'), el('ol', {},
    el('li', {}, '패드를 학교 와이파이에 이어요. PC는 유선이어도 괜찮아요. 다만 학교가 두 망을 나눠 두었으면 닿지 않아요.'),
    el('li', {}, '윈도우가 "액세스를 허용할까요?"라고 물었을 때 취소했다면, 목록에서 와다다올림픽을 찾아 개인과 공용에 모두 표시해요. PC 관리자 암호가 필요할 수 있어요.', el('br'), fire), swap,
    el('li', {}, '그래도 안 열리면 학교 인터넷이나 보안 프로그램이 막은 거예요. 이 화면을 학교 정보 담당 선생님께 보여 주세요.')));
  document.body.append(el('div', { className: 'desk' }, el('section', { className: 'left' }, title, hole, addr, other), el('main', { className: 'right' }, el('h1', {}, '와다다 올림픽'), el('div', { className: 'state', ariaLive: 'polite' }, big, sub), go, help,
    el('p', { className: 'foot' }, '검은 창을 닫으면 게임이 꺼져요. 별명과 기록은 이 PC에만 남아요. ', el('button', { type: 'button', onclick: () => post('folder') }, '기록 폴더 열기'), version))));
  let pick = '', drawn = '', listed = '', began = performance.now();
  const origin = (s: State) => `http://${pick || '127.0.0.1'}${s.port === 80 ? '' : ':' + s.port}`;
  const show = (s: State) => {
    const ips = s.addrs.map(a => a.ip); if (!ips.includes(pick)) { pick = ips[0] ?? ''; began = performance.now(); }
    const url = origin(s) + '/pc/pad'; hole.hidden = addr.hidden = !pick; title.textContent = pick ? '패드 카메라로 찍어 보세요' : '와이파이나 랜선을 이어 주세요';
    if (drawn !== url && pick) { drawn = url; const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), c = el('canvas', { width: (n + 2) * 8, height: (n + 2) * 8 }), p = c.getContext('2d')!; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p.fillRect((x + 1) * 8, (y + 1) * 8, 8, 8); hole.replaceChildren(c); addr.textContent = url.slice(7); }
    other.hidden = swap.hidden = ips.length < 2; other.textContent = `다른 주소로 바꾸기 (${ips.indexOf(pick) + 1}/${ips.length})`; other.onclick = () => { pick = ips[(ips.indexOf(pick) + 1) % ips.length]; began = performance.now(); show(s); };
    const here = s.pads.filter(p => p.here), done = here.filter(p => p.ms >= 0).map(p => p.ms).sort((a, b) => a - b), mid = done[done.length >> 1], wait = performance.now() - began > 60000;
    big.className = 'big ' + (done.length ? mid > SLOW ? 'care' : 'good' : wait ? 'care' : '');
    if (done.length) { big.textContent = mid > SLOW ? `패드 ${done.length}대가 이어졌지만 조금 느려요` : `돼요! 패드 ${done.length}대가 이어졌어요`; sub.textContent = `소식이 오가는 데 보통 ${(mid / 1000).toFixed(mid < 100 ? 3 : 2)}초. ${mid > SLOW ? '달리기는 조금 끊겨 보일 수 있어요.' : '함께하기를 해도 좋아요.'}`; }
    else if (here.length) { big.textContent = '패드가 닿았어요. 빠르기를 재는 중'; sub.textContent = '3초쯤 걸려요.'; }
    else if (!pick) { big.textContent = '이 PC가 아직 아무 망에도 이어져 있지 않아요'; sub.textContent = '이 PC 혼자서는 지금도 게임을 할 수 있어요.'; }
    else if (s.playing > 1) { big.textContent = `지금 화면 ${s.playing}대가 게임에 들어와 있어요`; sub.textContent = '패드가 이 PC에 잘 닿고 있어요.'; }
    else { big.textContent = wait ? '1분이 지나도 들어온 패드가 없어요' : '학생 패드가 이 PC에 닿는지 먼저 볼까요?'; sub.textContent = wait ? '아래의 "패드에서 화면이 안 열리면"을 눌러 보세요.' : '패드 한 대로 왼쪽 QR을 찍으면 여기에 결과가 나와요. 1분이면 돼요.'; }
    const key = JSON.stringify([s.classes, pick]); if (listed === key) return; listed = key; const open = (link: string) => () => { window.open(origin(s) + '/' + link, '_blank'); };
    go.replaceChildren(...s.classes.map(c => el('button', { type: 'button', className: 'main', onclick: open(c.link) }, (c.name || '우리 반 ' + c.code.slice(0, 4) + ' ' + c.code.slice(4)) + ' 열기', el('small', {}, `학생 ${c.kids}명`))), el('button', { type: 'button', className: s.classes.length ? '' : 'main', onclick: open(s.fresh) }, s.classes.length ? '새 반 만들기' : '게임 시작하기', el('small', {}, s.classes.length ? '반마다 QR이 따로 나와요' : '우리 반을 만들면 아이들용 QR이 나와요')));
    version.textContent = ' 판 ' + s.version;
  };
  const look = async () => { try { const r = await fetch('/pc/state', { cache: 'no-store' }); if (!r.ok) throw 0; show(await r.json()); } catch { big.className = 'big care'; big.textContent = '게임이 꺼져 있어요'; sub.textContent = '와다다올림픽을 다시 두 번 눌러 켜 주세요.'; } setTimeout(look, 1000); };
  void look();
}
dress(); if (location.pathname.replace(/\/$/, '').endsWith('/pad')) pad(); else desk();
