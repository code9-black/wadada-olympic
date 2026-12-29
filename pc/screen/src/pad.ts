/* 패드가 여는 시험 화면: 선생님 PC와 작은 소식을 스무 번 주고받아 빠르기를 잰다 */
import { el } from './dom.ts';

const TIMES = 20;
export function pad() {
  const face = el('div', { className: 'face' }, '…'), title = el('h1', {}, '선생님 PC와 잇는 중'), word = el('p', {}, '잠깐만 기다려요'), page = el('div', { className: 'pad' }, face, title, word); document.body.append(page);
  let tries = 0;
  const open = () => {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/pc/pad.ws`), got: number[] = []; let mine = 0, sent = 0;
    const late = setTimeout(() => ws.close(), 6000), ping = () => { sent = performance.now(); ws.send('p' + got.length); };
    ws.onmessage = e => {
      const s = String(e.data); if (s[0] === '{') { mine = JSON.parse(s).you; ping(); return; } if (s !== 'p' + got.length) return; got.push(performance.now() - sent); if (got.length < TIMES) { setTimeout(ping, 100); return; }
      clearTimeout(late); tries = 0; const ms = [...got].sort((a, b) => a - b)[TIMES >> 1]; ws.send('ms=' + ms.toFixed(1)); page.className = 'pad ok'; face.textContent = String(mine); title.textContent = '선생님 PC와 이어졌어요!'; word.textContent = '이 화면을 선생님께 보여 주세요. 내 번호는 ' + mine + '번이에요.';
    };
    ws.onclose = () => { clearTimeout(late); tries++; page.className = 'pad'; face.textContent = tries > 2 ? '!' : '…'; title.textContent = tries > 2 ? '선생님 PC와 끊겼어요' : '다시 잇는 중'; word.textContent = tries > 2 ? '화면은 열렸는데 실시간 연결이 안 돼요. 선생님께 보여 주세요.' : '잠깐만 기다려요'; setTimeout(open, 1500); };
  };
  open();
}
