// Sunset Strikers — every sound is synthesised in the browser with WebAudio:
// no audio files, no network. The context is created on the first user
// gesture (a click or a key), so the page never tries to play before it may.

let ctx = null;
let muted = false;
let crowdGain = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  ctx = new AudioCtx();
  // A low bed of crowd murmur that the cheers ride on.
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.0;
  const noise = makeNoiseBuffer(ctx, 2);
  const src = ctx.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 500;
  filter.Q.value = 0.6;
  src.connect(filter);
  filter.connect(crowdGain);
  crowdGain.connect(ctx.destination);
  src.start();
}

export function setMuted(value) {
  muted = value;
  if (ctx) ctx.destination.gain?.setValueAtTime(value ? 0 : 1, ctx.currentTime);
}

export function isMuted() {
  return muted;
}

function makeNoiseBuffer(audioCtx, seconds) {
  const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * seconds, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function tone({ freq, endFreq, type, dur, vol, when = 0 }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur, vol, freq, q }) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = makeNoiseBuffer(ctx, dur + 0.1);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

// A boot to the ball: a low thump, harder the harder the kick.
export function playKick(power) {
  tone({ freq: 150 + power * 60, endFreq: 55, type: 'sine', dur: 0.12, vol: 0.25 + power * 0.45 });
  noiseBurst({ dur: 0.05, vol: 0.1 + power * 0.15, freq: 900, q: 1 });
}

// The referee's whistle: one blast for kickoff, two for full time.
export function playWhistle(kind) {
  const blasts = kind === 'fulltime' ? [0, 0.35, 0.7] : [0];
  for (const at of blasts) {
    tone({ freq: 2350, type: 'square', dur: 0.28, vol: 0.12, when: at });
    tone({ freq: 2480, type: 'square', dur: 0.28, vol: 0.08, when: at });
  }
}

// The crowd roars: a swell of filtered noise, bigger for a goal.
export function playCheer(big) {
  if (!ctx || muted) return;
  noiseBurst({ dur: big ? 2.2 : 1.1, vol: big ? 0.5 : 0.28, freq: 800, q: 0.5 });
  if (crowdGain) {
    crowdGain.gain.setTargetAtTime(big ? 0.05 : 0.02, ctx.currentTime, 0.4);
    crowdGain.gain.setTargetAtTime(0.012, ctx.currentTime + (big ? 2.5 : 1.2), 1.2);
  }
}

// A little goal jingle: four rising notes over the roar.
export function playGoalJingle() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((freq, i) => tone({ freq, type: 'triangle', dur: 0.22, vol: 0.2, when: i * 0.11 }));
}

export function playPost() {
  tone({ freq: 1180, endFreq: 900, type: 'triangle', dur: 0.25, vol: 0.2 });
  tone({ freq: 240, endFreq: 180, type: 'sine', dur: 0.15, vol: 0.25 });
}

export function playBlip() {
  tone({ freq: 660, endFreq: 880, type: 'sine', dur: 0.09, vol: 0.15 });
}
