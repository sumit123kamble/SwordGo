const STORAGE_KEY = 'swordgo.muted';
const MASTER_VOLUME = 0.35;
const MIN_REPEAT_GAP = 0.03; // seconds: same sound can't retrigger faster than this

/**
 * Procedural sound effects (no audio files). Everything is built from
 * oscillators (tone) and filtered white noise (noise).
 *
 * Browsers block audio until the user interacts with the page, so the
 * AudioContext is created / resumed on the first key press or click.
 * Sounds requested before that are silently skipped.
 */
export class SoundManager {
  #ctx = null;
  #master = null;
  #noiseBuffer = null;
  #lastPlayed = {};

  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      /* storage unavailable: start unmuted */
    }

    const unlock = () => this.#unlock();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);
  }

  #unlock() {
    if (!this.#ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;

      const ctx = new Ctx();
      this.#ctx = ctx;

      // master gain -> compressor (prevents clipping when sounds stack) -> speakers
      this.#master = ctx.createGain();
      this.#master.gain.value = MASTER_VOLUME;
      const compressor = ctx.createDynamicsCompressor();
      this.#master.connect(compressor).connect(ctx.destination);

      // 1.5s of white noise, reused by every noise sound
      const length = Math.floor(ctx.sampleRate * 1.5);
      this.#noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.#noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.#ctx.state === 'suspended') this.#ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (!this.muted) this.play('menuSelect'); // audible confirmation
  }

  /** Play a named effect. `volume` (0..1) scales it, e.g. for distance falloff. */
  play(name, volume = 1) {
    const ctx = this.#ctx;
    if (this.muted || !ctx || ctx.state !== 'running') return;

    const sfx = SFX[name];
    if (!sfx) return;

    const now = ctx.currentTime;
    if (now - (this.#lastPlayed[name] ?? -1) < MIN_REPEAT_GAP) return;
    this.#lastPlayed[name] = now;

    sfx(this, volume);
  }

  // ----------------------------------------------------- Synth primitives ----

  /** Oscillator with a pitch glide (freq -> freqEnd) and a fast attack / exponential decay. */
  tone({ freq, freqEnd = freq, type = 'square', duration = 0.15, volume = 0.2, delay = 0, attack = 0.005 }) {
    const ctx = this.#ctx;
    const t0 = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain).connect(this.#master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /** Filtered white noise with an optional filter sweep (freq -> freqEnd). */
  noise({ duration = 0.1, volume = 0.2, filter = 'lowpass', freq = 1000, freqEnd = freq, q = 1, delay = 0 }) {
    const ctx = this.#ctx;
    const t0 = ctx.currentTime + delay;

    const src = ctx.createBufferSource();
    src.buffer = this.#noiseBuffer;

    const biquad = ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.Q.value = q;
    biquad.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== freq) {
      biquad.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(biquad).connect(gain).connect(this.#master);
    src.start(t0, Math.random() * 0.5); // random offset: no two hits sound identical
    src.stop(t0 + duration + 0.02);
  }
}

/** Play a rising / falling run of notes (arpeggio). */
function notes(s, freqs, { type = 'square', step = 0.07, duration = 0.12, volume = 0.15 }, v) {
  freqs.forEach((freq, i) => {
    s.tone({ freq, type, duration, volume: volume * v, delay: i * step });
  });
}

/**
 * The sound bank. Each entry gets the SoundManager `s` and a volume factor `v`.
 * Tweak pitches, durations and volumes here.
 */
const SFX = {
  // ---- Combat ----
  swing: (s, v) =>
    s.noise({ duration: 0.12, volume: 0.16 * v, filter: 'bandpass', freq: 500, freqEnd: 2200, q: 1.2 }),

  hit: (s, v) => {
    s.noise({ duration: 0.07, volume: 0.22 * v, filter: 'highpass', freq: 1500 });
    s.tone({ freq: 240, freqEnd: 90, type: 'square', duration: 0.1, volume: 0.18 * v });
  },

  kill: (s, v) => {
    s.tone({ freq: 320, freqEnd: 50, type: 'sawtooth', duration: 0.28, volume: 0.2 * v });
    s.noise({ duration: 0.25, volume: 0.22 * v, filter: 'lowpass', freq: 1800, freqEnd: 200 });
  },

  clang: (s, v) => {
    s.tone({ freq: 1100, freqEnd: 900, type: 'square', duration: 0.06, volume: 0.12 * v });
    s.noise({ duration: 0.05, volume: 0.12 * v, filter: 'highpass', freq: 3000 });
  },

  shoot: (s, v) =>
    s.tone({ freq: 700, freqEnd: 180, type: 'square', duration: 0.12, volume: 0.1 * v }),

  hurt: (s, v) => {
    s.tone({ freq: 220, freqEnd: 70, type: 'sawtooth', duration: 0.3, volume: 0.2 * v });
    s.noise({ duration: 0.2, volume: 0.18 * v, filter: 'lowpass', freq: 1200, freqEnd: 300 });
  },

  death: (s, v) => {
    s.tone({ freq: 420, freqEnd: 35, type: 'sawtooth', duration: 0.8, volume: 0.22 * v });
    s.noise({ duration: 0.7, volume: 0.22 * v, filter: 'lowpass', freq: 2000, freqEnd: 100 });
  },
  roar: (s, v) => {
    s.tone({ freq: 140, freqEnd: 60, type: 'sawtooth', duration: 0.9, volume: 0.22 * v });
    s.noise({ duration: 0.9, volume: 0.14 * v, filter: 'lowpass', freq: 900, freqEnd: 150 });
  },

  slam: (s, v) => {
    s.tone({ freq: 90, freqEnd: 35, type: 'sine', duration: 0.35, volume: 0.35 * v });
    s.noise({ duration: 0.3, volume: 0.25 * v, filter: 'lowpass', freq: 800, freqEnd: 120 });
  },
  // ---- Movement ----
  jump: (s, v) =>
    s.tone({ freq: 260, freqEnd: 560, type: 'square', duration: 0.13, volume: 0.12 * v }),

  land: (s, v) =>
    s.noise({ duration: 0.09, volume: 0.16 * v, filter: 'lowpass', freq: 500 }),

  // ---- Pickups & progress ----
  coin: (s, v) => {
    s.tone({ freq: 988, type: 'square', duration: 0.06, volume: 0.1 * v });
    s.tone({ freq: 1319, type: 'square', duration: 0.14, volume: 0.1 * v, delay: 0.06 });
  },

  heal: (s, v) => notes(s, [523, 659, 784], { type: 'triangle', step: 0.07, duration: 0.12, volume: 0.18 }, v),

  levelup: (s, v) => notes(s, [523, 659, 784, 1047], { type: 'square', step: 0.09, duration: 0.14, volume: 0.13 }, v),

  checkpoint: (s, v) => {
    s.tone({ freq: 659, type: 'triangle', duration: 0.12, volume: 0.18 * v });
    s.tone({ freq: 880, type: 'triangle', duration: 0.25, volume: 0.18 * v, delay: 0.1 });
  },

  complete: (s, v) =>
    notes(s, [523, 659, 784, 1047, 1319], { type: 'square', step: 0.12, duration: 0.25, volume: 0.13 }, v),

  // ---- UI ----
  menuMove: (s, v) => s.tone({ freq: 520, type: 'square', duration: 0.04, volume: 0.07 * v }),

  menuSelect: (s, v) => {
    s.tone({ freq: 700, type: 'square', duration: 0.05, volume: 0.09 * v });
    s.tone({ freq: 1000, type: 'square', duration: 0.08, volume: 0.09 * v, delay: 0.05 });
  },
};