// Synthesised sound: no audio files, just the Web Audio oscillator, so the game
// stays a handful of static files. Everything is guarded: if audio is unavailable
// (or the player never interacts) the game plays silent and never throws.

/** Notes of a soft pentatonic climb, one per combo step. */
const COMBO_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0];

export function createAudio() {
  let context = null;
  let master = null;

  /** Build the context on first use: browsers only allow sound after a gesture. */
  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  /** One short tone: a sine that slides from `from` to `to` and fades out. */
  function tone(from, to, seconds, when = 0, type = 'sine') {
    if (!ensure() || context.state === 'suspended') return;
    try {
      void context.resume();
      const start = context.currentTime + when;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), start + seconds);
      gain.gain.setValueAtTime(0.9, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  return {
    /** A warm chime when an ember is caught; it climbs the scale with the combo. */
    collect(combo) {
      const note = COMBO_NOTES[Math.min(Math.max(combo - 1, 0), COMBO_NOTES.length - 1)];
      tone(note, note * 1.5, 0.22);
      tone(note * 2, note * 2, 0.12, 0.02);
    },
    /** A bright arpeggio for a golden ember. */
    golden() {
      tone(784, 784, 0.14);
      tone(988, 988, 0.14, 0.07);
      tone(1175, 1568, 0.3, 0.14);
    },
    /** A low thud when a gust or a bat catches the moth. */
    hit() {
      tone(180, 55, 0.35, 0, 'triangle');
      tone(90, 40, 0.3, 0.02, 'sawtooth');
    },
    /** A soft whoosh for the dash. */
    dash() {
      tone(320, 880, 0.14, 0, 'sine');
    },
    /** A little rising fanfare when a wave is cleared. */
    waveClear() {
      tone(523, 523, 0.12);
      tone(659, 659, 0.12, 0.1);
      tone(784, 784, 0.12, 0.2);
      tone(1047, 1047, 0.28, 0.3);
    },
    /** A falling phrase for game over. */
    gameOver() {
      tone(392, 392, 0.25);
      tone(330, 330, 0.25, 0.22);
      tone(262, 196, 0.5, 0.44);
    },
  };
}
