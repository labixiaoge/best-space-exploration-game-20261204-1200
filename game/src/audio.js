// Stardust Voyage 《星尘远航》— synthesized sound.
// Every sound is a WebAudio oscillator shaped in code: no audio files,
// no network, and silence when the context is missing (headless runs).
let audioCtx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureAudio() {
  if (muted) return null;
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

// A soft rising blip for clicks and confirmations.
export function playClick() {
  tone(660, 0.08, 'sine', 0.08, 880);
}

// The engine hum: a low sawtooth that slides up as thrust builds.
export function playThrust() {
  tone(90, 0.35, 'sawtooth', 0.05, 140);
}

// The scan ping: a clear two-note answer when the wave goes out.
export function playScanPing() {
  tone(880, 0.25, 'sine', 0.12);
  setTimeout(() => tone(1318, 0.3, 'sine', 0.1), 120);
}

// The discovery chime: a small major arpeggio when something is found.
export function playDiscovery() {
  const notes = [523, 659, 784, 1046];
  notes.forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.11), i * 90));
}

// The relic chord: deeper, longer, for a fragment.
export function playRelic() {
  const notes = [392, 523, 659, 784];
  notes.forEach((f, i) => setTimeout(() => tone(f, 0.6, 'triangle', 0.12), i * 120));
}

// A low warning buzz when a route is blocked or fuel runs short.
export function playWarn() {
  tone(180, 0.25, 'square', 0.07, 120);
}
