// VOIDLIGHT sound: tiny WebAudio synth, no audio files. Every effect is one
// oscillator with an envelope, so the game stays silent until the player
// interacts (browsers require a gesture before audio starts anyway).
const NOTES = {
  shoot: { freq: 880, slide: -320, dur: 0.07, type: 'square', vol: 0.05 },
  kill: { freq: 320, slide: -240, dur: 0.16, type: 'sawtooth', vol: 0.08 },
  shard: { freq: 660, slide: 440, dur: 0.09, type: 'sine', vol: 0.07 },
  hurt: { freq: 160, slide: -90, dur: 0.3, type: 'sawtooth', vol: 0.12 },
  wave: { freq: 440, slide: 440, dur: 0.25, type: 'triangle', vol: 0.09 },
  over: { freq: 220, slide: -160, dur: 0.8, type: 'triangle', vol: 0.1 },
};

export function makeAudio() {
  let ctx = null;
  let muted = false;
  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Call once from the first user gesture; safe to call any time. */
    unlock() {
      if (!ctx) {
        try {
          ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch {
          ctx = null;
        }
      }
      if (ctx && ctx.state === 'suspended') void ctx.resume();
    },
    play(name) {
      if (muted || !ctx || ctx.state !== 'running') return;
      const note = NOTES[name];
      if (!note) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, note.freq + note.slide), now + note.dur);
      gain.gain.setValueAtTime(note.vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + note.dur + 0.02);
    },
  };
}
