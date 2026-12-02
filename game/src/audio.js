// Tiny WebAudio synth: a blip for buying, a two-note chime for selling, a low buzz for a
// rejected word, a bell for the closing market. No audio files, no network. Created lazily
// on the first user gesture, so browsers never autoplay-block it.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, at, dur, type, gain) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0.0001, ctx.currentTime + at);
    amp.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + at + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.02);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensure();
    },
    buy() {
      tone(660, 0, 0.09, 'triangle', 0.12);
    },
    pick() {
      tone(520, 0, 0.05, 'sine', 0.08);
    },
    sell() {
      tone(523, 0, 0.12, 'triangle', 0.14);
      tone(784, 0.09, 0.16, 'triangle', 0.14);
      tone(1046, 0.18, 0.2, 'triangle', 0.1);
    },
    bad() {
      tone(160, 0, 0.18, 'sawtooth', 0.07);
    },
    bell() {
      tone(880, 0, 0.3, 'sine', 0.12);
      tone(1318, 0.12, 0.4, 'sine', 0.08);
    },
  };
}
