// audio.js — every sound synthesised with WebAudio, no assets.
let ctx = null;
let muted = false;
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator(), g = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}
function noise(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const g = c.createGain(); g.gain.value = gain;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.08),
  move: () => { tone(220, 0.12, 'triangle', 0.06, 330); },
  swing: () => noise(0.14, 0.12),
  hit: () => { noise(0.18, 0.18); tone(140, 0.18, 'square', 0.08, 70); },
  crit: () => { noise(0.25, 0.22); tone(880, 0.3, 'sawtooth', 0.1, 220); },
  miss: () => tone(900, 0.16, 'sine', 0.06, 1400),
  heal: () => { tone(523, 0.25, 'sine', 0.09); tone(784, 0.35, 'sine', 0.09, null, 0.12); },
  level: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, null, i * 0.11)),
  death: () => tone(320, 0.6, 'triangle', 0.12, 60),
  phase: (enemy) => enemy
    ? [392, 330, 262].forEach((f, i) => tone(f, 0.2, 'triangle', 0.09, null, i * 0.12))
    : [262, 330, 392].forEach((f, i) => tone(f, 0.2, 'triangle', 0.09, null, i * 0.12)),
  win: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.16)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.11, null, i * 0.2)),
};
