/* 소리: 음악, 관중, 박수는 녹음(모두 CC0, 출처는 src/sound/CREDITS.md), 짧은 효과음은 Web Audio로 만든다.
   지지직거리지 않게 하는 세 가지: 모든 소리는 0에서 부드럽게 시작하고 끝난다, 한꺼번에 나는 소리의 수를 막는다,
   마지막에 소리 크기를 눌러 최대 크기를 넘지 않는다 */
import { LOUD, SONGS, pick, type Place } from './songs.ts';
import { KIDS } from './page.ts';
import crowdUrl from './sound/crowd.mp3';
import clapsUrl from './sound/claps.mp3';
import yayUrl from './sound/yay.mp3';
import roarUrl from './sound/roar.mp3';
import kidsUrl from './sound/kids.mp3';
import winUrl from './sound/win.mp3';
import clapUrl from './sound/clap.mp3';

const FILES = { crowd: crowdUrl, claps: clapsUrl, yay: yayUrl, roar: roarUrl, kids: kidsUrl, win: winUrl, clap: clapUrl };
type Name = keyof typeof FILES;
/* 되풀이하는 소리의 한 바퀴 길이(초). 파일은 이보다 조금 길어서 이음매가 안 들린다 */
const TURN: Partial<Record<Name, number>> = { crowd: 8.2, claps: 4.4 };
const CROWD = .6; // 관중과 박수를 줄이는 정도
const HEAD = .1; // 되풀이를 시작하는 자리

let ac: AudioContext | null = null, out: GainNode, noiseBuf: AudioBuffer, voices = 0;
const bufs: Partial<Record<Name, AudioBuffer>> = {}, loops: Partial<Record<Name, { src: AudioBufferSourceNode; g: GainNode }>> = {}, want: Partial<Record<Name, number>> = {};

async function bytes(url: string) {
  if (!url.startsWith('data:')) return fetch(KIDS + url.slice(url.indexOf('static/'))).then(r => { if (!r.ok) throw new Error('소리 파일'); return r.arrayBuffer(); });
  const s = atob(url.slice(url.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer;
}
async function loadAll(a: AudioContext) { // 하나씩 풀어서 느린 기기가 멈칫하지 않게 한다
  for (const n of ['clap', 'crowd', 'claps', 'yay', 'roar', 'win', 'kids'] as Name[]) {
    try { const raw = await bytes(FILES[n]); bufs[n] = await new Promise<AudioBuffer>((ok, no) => { void a.decodeAudioData(raw, ok, no)?.catch(no); }); if (want[n]) level(n, want[n]!, .4); } catch { /* 이 소리 없이 계속 */ }
  }
}
export function unlock(on: boolean) { // 브라우저는 버튼을 누른 뒤에만 소리를 허락한다
  live = on; if (ac) { if (ac.state !== 'running') void ac.resume(); return; }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const a = new AC({ latencyHint: .06 }); out = a.createGain(); out.gain.value = on ? 1 : 0; // 조금 넉넉히 미리 계산해 느린 기기에서도 끊기지 않게
    const lim = a.createDynamicsCompressor(), end = a.createGain(); lim.threshold.value = -4; lim.knee.value = 4; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .16; end.gain.value = .6;
    out.connect(lim); lim.connect(end); end.connect(a.destination);
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ac = a; void loadAll(a); if (place) void next();
  } catch { ac = null; }
}
/* 되풀이하는 소리의 크기를 천천히 바꾼다. 0이면 잦아든 뒤 멈춘다 */
function level(n: Name, v: number, slow: number) {
  want[n] = v; if (!ac) return; const buf = bufs[n]; let l = loops[n];
  if (v > 0 && !l && buf) { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; src.loop = true; src.loopStart = HEAD; src.loopEnd = HEAD + TURN[n]!; g.gain.value = 0; src.connect(g); g.connect(out); src.start(0, HEAD); l = loops[n] = { src, g }; }
  if (!l) return; const t = ac.currentTime; l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(v, t, slow);
  if (v <= 0) { delete loops[n]; l.src.stop(t + slow * 6); }
}
/* 배경 음악: 자리마다 songs.ts의 목록에서 한 곡을 골라 그 곡만 내려받고, 끝나면 다른 곡으로 넘어간다. 못 받으면 음악 없이 계속한다 */
let live = false, place: Place | null = null, turn = 0, song: { src: AudioBufferSourceNode; g: GainNode } | null = null, late = 0;
const LAST = 'wadada.song.', last: Partial<Record<Place, string>> = {};
function hushSong(slow: number) { if (!song || !ac) return; const { src, g } = song, t = ac.currentTime; song = null; src.onended = null; if (g.gain.cancelAndHoldAtTime) g.gain.cancelAndHoldAtTime(t); else g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, slow); src.stop(t + slow * 7); }
async function next() {
  const a = ac, at = place, my = ++turn; hushSong(.12); if (!a || !at || !live) return;
  const list = SONGS[at]; try { last[at] ??= localStorage.getItem(LAST + at) ?? ''; } catch { /* 저장이 막힌 기기 */ }
  const url = pick(list, last[at] ?? ''); if (!url) return;
  try {
    const wait = late - performance.now(); if (wait > 0) await new Promise(ok => setTimeout(ok, wait)); if (my !== turn) return;
    const raw = await bytes(url); if (my !== turn) return;
    const buf = await new Promise<AudioBuffer>((ok, no) => { void a.decodeAudioData(raw, ok, no)?.catch(no); }); if (my !== turn) return;
    last[at] = url; try { localStorage.setItem(LAST + at, url); } catch { /* 저장이 막힌 기기 */ }
    const src = a.createBufferSource(), g = a.createGain(), t = a.currentTime + .05, end = t + buf.duration, v = LOUD[at]; src.buffer = buf; src.connect(g); g.connect(out);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .4); g.gain.setValueAtTime(v, Math.max(t + .4, end - 2.5)); g.gain.linearRampToValueAtTime(0, Math.max(t + .5, end - .05));
    src.onended = () => { if (my === turn) void next(); }; src.start(t); song = { src, g };
  } catch { if (my === turn) late = performance.now() + 20000; if (my === turn && at === place) void next(); } // 인터넷이 끊겼으면 20초 뒤에 다시
}
/** 배경 음악이 나올 자리. null이면 잦아든다. 팡파르가 먼저인 자리는 wait초 뒤에 시작한다 */
export function music(at: Place | null, wait = 0) { if (at === place) return; place = at; late = performance.now() + wait * 1000; void next(); }
export const setOn = (on: boolean) => { const was = live; live = on; if (on !== was) void next(); if (ac) out.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .03); };
export const pause = (off: boolean) => { if (ac) void (off ? ac.suspend() : ac.resume()); };
/** 관중 웅성거림의 크기 0~1. 녹음이 잡음과 비슷해서 작게 내고, 아주 작은 소리(0.1까지)는 '지지직'으로 들리므로 아예 끈다 */
export const roar = (loud: number) => { const v = loud <= .1 ? 0 : loud * CROWD; if (Math.abs((want.crowd ?? 0) - v) > .03 || (!v && want.crowd)) level('crowd', v, .35); };
/** 이어지는 박수의 크기 0~1 */
export const claps = (loud: number) => { const v = loud * CROWD; if ((want.claps ?? 0) !== v) level('claps', v, v ? .25 : .5); };

const SHORT = .72; // 짧은 소리를 줄이는 정도. 겹쳐도 마지막 누르개가 거의 일하지 않아야 소리가 찌그러지지 않는다
const MOST = 22; // 한꺼번에 나는 짧은 소리의 수
function hush(node: AudioScheduledSourceNode) { voices++; node.onended = () => { voices--; }; }
function shot(n: Name, vol: number, wait = 0, rate = 1, pan = 0) {
  const buf = bufs[n]; if (!ac || !buf || voices >= MOST) return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol * SHORT; s.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
  hush(s); s.start(ac.currentTime + wait);
}
function shape(g: GainNode, t: number, vol: number, len: number, rise: number) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * SHORT, t + rise); g.gain.exponentialRampToValueAtTime(.001, t + len); g.gain.linearRampToValueAtTime(0, t + len + .01); }
function noise(len: number, freq: number, vol: number, type: BiquadFilterType = 'lowpass') {
  if (!ac || voices >= MOST) return;
  const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noiseBuf; n.loop = true; f.type = type; f.frequency.value = freq; shape(g, t, vol, len, .002);
  n.connect(f); f.connect(g); g.connect(out); hush(n); n.start(t, Math.random()); n.stop(t + len + .02);
}
function tone(freq: number, len: number, vol: number, type: OscillatorType = 'sine', wait = 0, to = freq) {
  if (!ac || voices >= MOST) return;
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, t + len); shape(g, t, vol, len, .005);
  o.connect(g); g.connect(out); hush(o); o.start(t); o.stop(t + len + .02);
}
const PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
export const sfx = {
  gun() { noise(.45, 2600, .8); tone(150, .22, .6, 'triangle', 0, 45); },
  step(left: boolean) { noise(.05, left ? 700 : 1000, .3); tone(left ? 130 : 160, .07, .3, 'sine', 0, 70); },
  ding(n: number) { const f = PENTA[Math.min(8, n / 3 | 0)]; tone(f, .22, .16, 'sine'); tone(f * 2, .12, .05, 'sine'); },
  bad() { tone(200, .14, .22, 'triangle', 0, 130); },
  /** 첨벙. 크기 0~1 */
  splash(size: number) { noise(.13 + size * .3, 900 + size * 500, .16 + size * .3); noise(.08 + size * .2, 2400, .05 + size * .08, 'bandpass'); },
  /** 푸하! 숨을 내쉬고 들이마신다 */
  breath() { noise(.3, 1300, .3, 'bandpass'); [440, 660].forEach((f, i) => tone(f, .16, .16, 'sine', i * .07, f * 1.3)); },
  /** 벽을 차고 나간다 */
  push(good: boolean) { tone(good ? 110 : 80, .22, .6, 'sine', 0, 42); noise(.4, 700, .35); if (good) [784, 1047, 1568].forEach((f, i) => tone(f, .26, .14, 'sine', .04 + i * .06)); },
  /** 활: 시위 당기기, 놓기, 과녁에 꽂히기 */
  bow() { tone(120, .4, .16, 'triangle', 0, 210); noise(.3, 500, .07, 'bandpass'); },
  shoot() { tone(260, .16, .35, 'triangle', 0, 90); noise(.22, 1800, .22, 'bandpass'); },
  hit(good: boolean) { noise(.07, 900, .5); tone(150, .14, .5, 'sine', 0, 70); if (good) [784, 1047, 1319].forEach((f, i) => tone(f, .24, .14, 'sine', .05 + i * .06)); },
  /** 철봉에서 휙 지나간다. 빠르기 0~1 */
  whoosh(v: number) { noise(.18 + v * .22, 350 + v * 900, .1 + v * .3, 'bandpass'); },
  /** 철봉을 탁 잡는다, 매트에 쿵 내린다 */
  grab() { tone(900, .08, .2, 'triangle', 0, 500); noise(.06, 1800, .25); },
  thud(good: boolean) { tone(good ? 120 : 90, .25, .7, 'sine', 0, 38); noise(.2, 420, .5); if (good) [784, 1047, 1568].forEach((f, i) => tone(f, .3, .15, 'sine', .05 + i * .07)); },
  bubble() { tone(300 + Math.random() * 200, .09, .1, 'sine', 0, 800); },
  /** 펜싱: 칼 부딪힘 챙!, 휘두르는 바람, 득점 신호 삐- */
  clang() { [2093, 3136, 4410].forEach((f, i) => tone(f, .3 - i * .07, .13 - i * .035, 'sine', 0, f * .985)); noise(.04, 3200, .18, 'bandpass'); },
  swish() { noise(.13, 1500, .2, 'bandpass'); },
  lamp(mine: boolean) { tone(mine ? 988 : 587, .5, .2, 'triangle'); tone(mine ? 1976 : 1174, .5, .05, 'sine'); },
  /** 태권도: 전자호구 퍽!, 막기 탁! */
  pop(big: boolean) { tone(big ? 170 : 130, .18, .7, 'sine', 0, 45); noise(.09, big ? 1400 : 900, .55); if (big) [784, 1175, 1568].forEach((f, i) => tone(f, .24, .14, 'sine', .06 + i * .06)); else tone(784, .2, .14, 'sine', .06); },
  block() { tone(240, .09, .4, 'triangle', 0, 120); noise(.05, 1100, .4); },
  /** 바둑돌을 나무판에 딱! */
  stone(white: boolean) { noise(.035, 2600, .5, 'bandpass'); tone(white ? 1250 : 1080, .05, .3, 'triangle', 0, 640); tone(white ? 240 : 205, .1, .42, 'sine', 0, 110); },
  tick(left: boolean) { tone(left ? 520 : 660, .07, .2, 'triangle'); },
  ready() { tone(440, .18, .25, 'triangle'); },
  heart() { tone(70, .12, .5, 'sine', 0, 45); tone(60, .12, .35, 'sine', .14, 40); },
  fall() { tone(500, .3, .2, 'triangle', 0, 120); noise(.12, 500, .4); },
  flash() { noise(.2, 5000, .1, 'highpass'); },
  /** 박자에 맞춰 관중이 함께 치는 손뼉. 이어질수록 여러 명이 친다 */
  clap(combo: number) { const n = Math.min(4, 1 + (combo / 6 | 0)); for (let i = 0; i < n; i++) shot('clap', .42 / Math.sqrt(n), i * .012, .9 + i * .09, (i % 2 ? .5 : -.5) * (n > 1 ? 1 : 0)); },
  /** 관중 함성: 0 짧게, 1 크게, 2 아이들 */
  cheer(size: 0 | 1 | 2) { if (size === 0) shot('yay', .6); else if (size === 1) shot('roar', .75); else shot('kids', .4); },
  win() { shot('win', .8); shot('roar', .65, .15); shot('kids', .35, .9); },
  done() { shot('yay', .7); [523, 659, 784].forEach((f, i) => tone(f, .22, .2, 'triangle', i * .14)); }
};
