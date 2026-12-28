/* 소리: 파일 없이 Web Audio로 만들어 낸다 */
let ac: AudioContext | null = null, crowd: GainNode, out: GainNode, noiseBuf: AudioBuffer;

export function unlock(on: boolean) { // 브라우저는 버튼을 누른 뒤에만 소리를 허락한다
  if (ac) { if (ac.state !== 'running') void ac.resume(); return; }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const a = new AC(); out = a.createGain(); out.gain.value = on ? .8 : 0;
    const lim = a.createDynamicsCompressor(); out.connect(lim); lim.connect(a.destination);
    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = a.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .5;
    crowd = a.createGain(); crowd.gain.value = 0; n.connect(f); f.connect(crowd); crowd.connect(out); n.start(); ac = a;
  } catch { ac = null; }
}
/* 처음 화면의 신나는 배경 음악. 한 박씩 미리 예약해 둔다 */
const TUNE = [523, 0, 659, 784, 0, 784, 880, 784, 659, 0, 523, 659, 587, 0, 392, 0, 523, 0, 659, 784, 0, 1047, 880, 784, 880, 784, 659, 587, 523, 0, 523, 0], BASS = [131, 131, 175, 196, 131, 131, 196, 131];
let song = 0, at = 0, n = 0;
export function music(on: boolean) {
  if (!on) { clearInterval(song); song = 0; return; }
  if (!ac || song) return; at = ac.currentTime + .08; n = 0;
  song = window.setInterval(() => {
    if (!ac || ac.state !== 'running') return; if (at < ac.currentTime) at = ac.currentTime + .05;
    while (at < ac.currentTime + .25) { const w = at - ac.currentTime, f = TUNE[n % 32], b = BASS[(n >> 2) % 8]; if (f) tone(f, .13, .09, 'square', w); tone(n % 2 ? b * 2 : b, .1, .16, 'triangle', w); if (n % 4 === 2) tone(2400, .03, .05, 'square', w, 900); at += .155; n++; }
  }, 90);
}
export const setOn = (on: boolean) => { if (ac) out.gain.value = on ? .8 : 0; };
export const pause = (off: boolean) => { if (ac) void (off ? ac.suspend() : ac.resume()); };
export const roar = (v: number) => { if (ac) crowd.gain.setTargetAtTime(v, ac.currentTime, .3); };

function noise(len: number, freq: number, vol: number, type: BiquadFilterType = 'lowpass') {
  if (!ac) return;
  const t = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random()); n.stop(t + len);
}
function tone(freq: number, len: number, vol: number, type: OscillatorType = 'sine', wait = 0, to = freq) {
  if (!ac) return;
  const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + len);
}
const PENTA = [784, 880, 1047, 1175, 1319, 1568];
export const sfx = {
  gun() { noise(.5, 2600, 1); tone(160, .25, .9, 'square', 0, 40); },
  step(left: boolean) { noise(.05, left ? 700 : 1000, .5); tone(left ? 130 : 160, .05, .35, 'sine', 0, 70); },
  ding(n: number) { tone(PENTA[Math.min(5, n / 4 | 0)], .14, .13, 'triangle'); },
  bad() { tone(190, .1, .16, 'square', 0, 120); },
  tick(left: boolean) { tone(left ? 520 : 660, .06, .2, 'triangle'); },
  ready() { tone(440, .18, .25, 'triangle'); },
  heart() { tone(70, .12, .7, 'sine', 0, 45); tone(60, .12, .5, 'sine', .14, 40); },
  fall() { tone(500, .3, .2, 'triangle', 0, 120); noise(.12, 500, .5); },
  flash() { noise(.25, 5000, .15, 'highpass'); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? .6 : .16, .24, 'triangle', i * .13)); },
  done() { [523, 659, 784].forEach((f, i) => tone(f, .22, .2, 'triangle', i * .14)); }
};
