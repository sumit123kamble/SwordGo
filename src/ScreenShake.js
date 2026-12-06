const MAX_OFFSET = 16;  // pixels at full trauma
const DECAY = 1.8;      // trauma lost per second

/**
 * "Trauma" screen shake. Events add trauma (0..1); the offset scales with
 * trauma SQUARED, so small hits give a subtle nudge while big hits stack
 * into a strong shake, and everything fades smoothly.
 *   ~0.35 -> about 2px    ~0.7 -> about 8px    1.0 -> 16px
 */
export class ScreenShake {
  constructor() {
    this.trauma = 0;
  }

  add(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  reset() {
    this.trauma = 0;
  }

  update(dt) {
    this.trauma = Math.max(0, this.trauma - DECAY * dt);
  }

  /** Random offset for this render frame. */
  sample() {
    const s = this.trauma * this.trauma;
    return {
      x: (Math.random() * 2 - 1) * MAX_OFFSET * s,
      y: (Math.random() * 2 - 1) * MAX_OFFSET * s,
    };
  }
}