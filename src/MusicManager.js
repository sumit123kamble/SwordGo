const LOOKAHEAD = 0.25;      // schedule notes this far ahead of "now" (seconds)
const TICK_MS = 40;          // scheduler interval
const MUSIC_VOLUME = 0.14;   // overall music level (sound effects sit around the same loudness)
const DUCK_VOLUME = 0.05;    // lowered level while paused / choosing a perk
const FADE_IN = 0.4;
const FADE_OUT = 0.6;

const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
const CHORDS = { m: [0, 3, 7], M: [0, 4, 7] }; // minor / major triads (semitones)

/**
 * Track data. Everything is a 16-step (sixteenth-note) bar:
 *   bpm      tempo
 *   root     MIDI note of the bass tonic (40 = E2, 45 = A2, 48 = C3 ...)
 *   prog     chord per bar, looping: [semitone offset from root, 'm' | 'M']
 *   bass     16 chars, 'x' = play the chord root
 *   arp      16 chars, 'x' = play the next arpeggio note (chord tones, then the octave)
 *   pad      true = sustained chord every bar
 *   drums    { kick, snare, hat }: 16 chars each, 'x' = hit
 *   bassType / arpType   oscillator waveform
 */
const boss = {
  bpm: 148,
  root: 40, // E minor
  prog: [[0, 'm'], [-4, 'M'], [0, 'm'], [1, 'M']],
  bass: 'x.xx.x.xx.xx.x.x',
  arp: 'xxxxxxxxxxxxxxxx',
  drums: {
    kick: 'x..xx...x..xx...',
    snare: '....x.......x..x',
    hat: 'x.x.x.x.x.x.x.xx',
  },
};

const TRACKS = {
  title: {
    bpm: 76,
    root: 45, // A minor: Am F C G
    prog: [[0, 'm'], [-4, 'M'], [3, 'M'], [-2, 'M']],
    bass: 'x.......x.......',
    arp: 'x.x.x.x.x.x.x.x.',
    arpType: 'triangle',
    pad: true,
  },
  hills: {
    bpm: 124,
    root: 48, // C major: C Am F G
    prog: [[0, 'M'], [-3, 'm'], [-7, 'M'], [-5, 'M']],
    bass: 'x..x..x.x..x..x.',
    arp: 'x.x.x.x.x.x.x.x.',
    drums: {
      kick: 'x...x...x...x...',
      snare: '....x.......x...',
      hat: '..x...x...x...x.',
    },
  },
  keep: {
    bpm: 108,
    root: 38, // D minor: Dm C Bb A
    prog: [[0, 'm'], [-2, 'M'], [-4, 'M'], [-5, 'M']],
    bass: 'x.x...x.x.x...x.',
    arp: 'x.x.xx.x.x.xx.x.',
    pad: true,
    drums: {
      kick: 'x.....x.x.....x.',
      snare: '....x.......x...',
      hat: 'x.x.x.x.x.x.x.x.',
    },
  },
  arena: { // tense calm before the boss wakes
    bpm: 70,
    root: 40, // E minor: Em Em C D
    prog: [[0, 'm'], [0, 'm'], [-4, 'M'], [-2, 'M']],
    bass: 'x...............',
    arp: '....x.......x...',
    arpType: 'triangle',
    pad: true,
  },
  boss,
  boss2: { // phase 2: faster and more frantic
    ...boss,
    bpm: 172,
    drums: { ...boss.drums, kick: 'x.xxx.xxx.xxx.xx' },
  },
  victory: {
    bpm: 100,
    root: 48, // C major: C G Am F
    prog: [[0, 'M'], [-5, 'M'], [-3, 'm'], [-7, 'M']],
    bass: 'x.......x.......',
    arp: 'x.x.x.x.x.x.x.x.',
    arpType: 'triangle',
    pad: true,
    drums: { hat: '..x...x...x...x.' },
  },
};

/**
 * Procedural background music.
 *
 * Uses its own AudioContext and a lookahead scheduler: every TICK_MS it
 * schedules the notes that fall inside the next LOOKAHEAD seconds, so timing is
 * sample-accurate and never depends on the frame rate.
 *
 * The game only calls setTrack(name | null) and setDuck(bool). Changing the
 * track crossfades. Music respects SoundManager.muted (the M key), stops
 * while the browser tab is hidden, and starts after the first key press or
 * click (browsers block audio before that).
 */
export class MusicManager {
  #ctx = null;
  #bus = null;
  #noise = null;
  #wanted = null;
  #current = null;
  #duck = false;
  #lastTarget = -1;

  constructor(audio) {
    this.audio = audio; // SoundManager: read for its `muted` flag

    const unlock = () => this.#unlock();
    window.addEventListener('keydown', unlock);
    window.addEventListener('pointerdown', unlock);

    document.addEventListener('visibilitychange', () => {
      if (!this.#ctx) return;
      if (document.hidden) this.#ctx.suspend();
      else this.#ctx.resume();
    });

    setInterval(() => this.#tick(), TICK_MS);
  }

  setTrack(name) {
    this.#wanted = name;
  }

  setDuck(on) {
    this.#duck = on;
  }

  #unlock() {
    if (!this.#ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;

      const ctx = new Ctx();
      this.#ctx = ctx;

      // bus (volume) -> compressor (stops stacked layers clipping) -> speakers
      this.#bus = ctx.createGain();
      this.#bus.gain.value = 0; // faded in by #tick
      const compressor = ctx.createDynamicsCompressor();
      this.#bus.connect(compressor).connect(ctx.destination);

      // 1s of white noise shared by the drum sounds
      const length = ctx.sampleRate;
      this.#noise = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = this.#noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.#ctx.state === 'suspended' && !document.hidden) this.#ctx.resume();
  }

  // ------------------------------------------------------------ Scheduler ----

  #tick() {
    const ctx = this.#ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Volume: muted / ducked / normal
    const target = this.audio.muted ? 0 : this.#duck ? DUCK_VOLUME : MUSIC_VOLUME;
    if (target !== this.#lastTarget) {
      this.#bus.gain.setTargetAtTime(target, now, 0.08);
      this.#lastTarget = target;
    }

    // Track change -> crossfade
    if ((this.#current?.name ?? null) !== this.#wanted) this.#switchTo(this.#wanted, now);

    const cur = this.#current;
    if (!cur) return;

    if (cur.nextTime < now - 0.2) cur.nextTime = now + 0.05; // fell behind (tab stall)

    const stepDur = 60 / cur.track.bpm / 4;
    while (cur.nextTime < now + LOOKAHEAD) {
      this.#scheduleStep(cur, cur.step, cur.nextTime, stepDur);
      cur.nextTime += stepDur;
      cur.step++;
    }
  }

  #switchTo(name, now) {
    // Fade out whatever is playing
    const old = this.#current;
    if (old) {
      const g = old.gain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0, now + FADE_OUT);
      setTimeout(() => old.gain.disconnect(), (FADE_OUT + 0.5) * 1000);
    }

    const track = name ? TRACKS[name] : null;
    if (!track) {
      this.#current = null;
      return;
    }

    // Fade in the new one on its own gain node
    const gain = this.#ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + FADE_IN);
    gain.connect(this.#bus);

    this.#current = { name, track, gain, step: 0, nextTime: now + 0.08, arpCount: 0 };
  }

  /** Schedule everything that happens on sixteenth-note step `i`, at audio time `t`. */
  #scheduleStep(inst, i, t, stepDur) {
    const tr = inst.track;
    const s = i % 16;
    const bar = Math.floor(i / 16) % tr.prog.length;
    const [offset, quality] = tr.prog[bar];
    const rootMidi = tr.root + offset;
    const tones = CHORDS[quality];
    const out = inst.gain;

    if (s === 0 && tr.pad) this.#pad(out, rootMidi + 12, tones, t, stepDur * 16);

    if (tr.bass?.[s] === 'x') {
      this.#note(out, {
        midi: rootMidi, t, dur: stepDur * 1.8,
        type: tr.bassType ?? 'sawtooth', vol: 0.4, cutoff: 500,
      });
    }

    if (tr.arp?.[s] === 'x') {
      const sequence = [0, tones[1], tones[2], 12];
      const tone = sequence[inst.arpCount++ % sequence.length];
      this.#note(out, {
        midi: rootMidi + 24 + tone, t, dur: stepDur * 0.9,
        type: tr.arpType ?? 'square', vol: 0.14, cutoff: 3000,
      });
    }

    const d = tr.drums;
    if (d) {
      if (d.kick?.[s] === 'x') this.#kick(out, t);
      if (d.snare?.[s] === 'x') this.#snare(out, t);
      if (d.hat?.[s] === 'x') this.#hat(out, t);
    }
  }

  // ------------------------------------------------------ Instruments ----

  /** One pitched note: oscillator -> optional lowpass -> fast attack, exponential decay. */
  #note(dest, { midi, t, dur, type, vol, cutoff }) {
    const ctx = this.#ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = midiToFreq(midi);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    if (cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoff;
      osc.connect(filter).connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(dest);

    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Sustained triad with a slow swell, one per bar. */
  #pad(dest, baseMidi, tones, t, dur) {
    const ctx = this.#ctx;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.1, t + 0.4);
    gain.gain.setValueAtTime(0.1, t + dur - 0.35);
    gain.gain.linearRampToValueAtTime(0.0001, t + dur);
    gain.connect(dest);

    for (const tone of tones) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = midiToFreq(baseMidi + tone);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  #kick(dest, t) {
    const ctx = this.#ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);

    osc.connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  #snare(dest, t) {
    this.#noiseHit(dest, t, { filter: 'bandpass', freq: 1800, q: 0.8, vol: 0.3, dur: 0.14 });

    const ctx = this.#ctx; // short body tone under the noise
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(gain).connect(dest);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  #hat(dest, t) {
    this.#noiseHit(dest, t, { filter: 'highpass', freq: 7000, q: 1, vol: 0.08, dur: 0.05 });
  }

  #noiseHit(dest, t, { filter, freq, q, vol, dur }) {
    const ctx = this.#ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.#noise;

    const biquad = ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.frequency.value = freq;
    biquad.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(biquad).connect(gain).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }
}