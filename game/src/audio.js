// All sound is synthesized with WebAudio: no audio files, no network, and
// nothing to load. Every call is guarded, so the game plays silent until the
// first user gesture unlocks the audio context (and in a headless screenshot).
export function createAudio() {
  let context = null;
  let unlocked = false;

  function ensure() {
    if (unlocked) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
      unlocked = true;
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(gain, ctx.currentTime + when);
      amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + dur + 0.02);
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }

  function noise(dur, gain) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const amp = ctx.createGain();
      amp.gain.value = gain;
      src.connect(amp);
      amp.connect(ctx.destination);
      src.start();
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }

  return {
    /** Call on the first gesture; afterwards the other sounds may play. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    kick() {
      tone(140, 0.09, 'sine', 0.25);
    },
    whistle(long = false) {
      tone(2200, 0.16, 'square', 0.12);
      tone(2200, 0.16, 'square', 0.12, 0.22);
      if (long) tone(2200, 0.5, 'square', 0.12, 0.44);
    },
    cheer() {
      noise(1.2, 0.3);
      tone(523, 0.5, 'triangle', 0.12, 0.05);
      tone(659, 0.5, 'triangle', 0.12, 0.15);
      tone(784, 0.7, 'triangle', 0.14, 0.25);
    },
  };
}
