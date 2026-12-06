import { FIXED_STEP, MAX_FRAME_TIME } from './constants.js';

/**
 * Fixed-timestep loop driven by requestAnimationFrame.
 *
 * Real elapsed time (delta) is accumulated and consumed in constant
 * FIXED_STEP slices, so physics behaves identically on 60/120/144/240 Hz
 * displays and fast bodies can't tunnel through thin platforms.
 * Rendering happens once per animation frame.
 */
export class Engine {
  #running = false;
  #last = 0;
  #accumulator = 0;
  #rafId = 0;

  constructor({ update, render, step = FIXED_STEP }) {
    this.update = update;
    this.render = render;
    this.step = step;
  }

  start() {
    if (this.#running) return;
    this.#running = true;
    this.#last = performance.now();
    this.#accumulator = 0;
    this.#rafId = requestAnimationFrame(this.#frame);
  }

  stop() {
    this.#running = false;
    cancelAnimationFrame(this.#rafId);
  }

  #frame = (now) => {
    if (!this.#running) return;

    // Delta in seconds, clamped to avoid the "spiral of death".
    const delta = Math.min((now - this.#last) / 1000, MAX_FRAME_TIME);
    this.#last = now;
    this.#accumulator += delta;

    while (this.#accumulator >= this.step) {
      this.update(this.step);
      this.#accumulator -= this.step;
    }

    this.render();
    this.#rafId = requestAnimationFrame(this.#frame);
  };
}