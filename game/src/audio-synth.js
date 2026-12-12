// Synthesised WebAudio sounds: no audio files, no network, just oscillators
// shaped into card snaps, hits, ward chimes and a quiet starfield pad.
let context = null;
let muted = false;
let padNodes = null;

export function setMuted(value) {
  muted = Boolean(value);
  if (muted) stopPad();
  return muted;
}
export function isMuted() {
  return muted;
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, duration, type = 'sine', gainValue = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), start + duration);
  gain.gain.setValueAtTime(gainValue, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export const Sound = {
  cardSnap() { tone(880, 0.08, 'triangle', 0.1, 1320); },
  summon() { tone(392, 0.18, 'triangle', 0.12); tone(587, 0.22, 'triangle', 0.1, null, 0.07); },
  hit() { tone(160, 0.14, 'square', 0.1, 70); },
  bigHit() { tone(110, 0.3, 'sawtooth', 0.14, 45); tone(55, 0.35, 'sine', 0.16, 35); },
  block() { tone(520, 0.1, 'triangle', 0.09, 390); },
  ward() { tone(1046, 0.25, 'sine', 0.12); tone(1568, 0.3, 'sine', 0.08, null, 0.06); },
  heal() { tone(659, 0.2, 'sine', 0.1); tone(988, 0.28, 'sine', 0.09, null, 0.09); },
  gold() { tone(1318, 0.09, 'square', 0.05); tone(1760, 0.14, 'square', 0.05, null, 0.06); },
  turn() { tone(440, 0.12, 'triangle', 0.08, 554); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)); },
  click() { tone(700, 0.05, 'triangle', 0.06); },
};

export function startPad() {
  if (muted || padNodes) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const gain = ctx.createGain();
  gain.gain.value = 0.018;
  const oscillators = [110, 164.8, 220].map((freq) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start();
    return osc;
  });
  gain.connect(ctx.destination);
  padNodes = { gain, oscillators };
}

export function stopPad() {
  if (!padNodes) return;
  for (const osc of padNodes.oscillators) {
    try { osc.stop(); } catch { /* already stopped */ }
  }
  padNodes = null;
}
