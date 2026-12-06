import { CAMERA_SMOOTHING, CAMERA_LOOKAHEAD } from './constants.js';

const Y_SMOOTHING = 7; // vertical follow speed (only matters in levels taller than the screen)

/**
 * Smooth follow camera. Horizontal: looks a little ahead of the player.
 * Vertical: keeps the player a bit below the screen centre. In levels exactly
 * one screen tall the clamp pins it at 0, so the first three stages behave as before.
 */
export class Camera {
  constructor({ viewW, viewH, worldW, worldH, smoothing = CAMERA_SMOOTHING }) {
    this.viewW = viewW;
    this.viewH = viewH;
    this.worldW = worldW;
    this.worldH = worldH;
    this.smoothing = smoothing;
    this.x = 0;
    this.y = 0;
  }

  /** Snap instantly (use on spawn / respawn / level load). */
  snapTo(target) {
    this.x = this.#desiredX(target);
    this.y = this.#desiredY(target);
    this.#clamp();
  }

  follow(target, dt) {
    // Exponential smoothing: identical feel regardless of step size.
    const tx = 1 - Math.exp(-this.smoothing * dt);
    const ty = 1 - Math.exp(-Y_SMOOTHING * dt);
    this.x += (this.#desiredX(target) - this.x) * tx;
    this.y += (this.#desiredY(target) - this.y) * ty;
    this.#clamp();
  }

  #desiredX(target) {
    const lookAhead = (target.facing ?? 0) * CAMERA_LOOKAHEAD;
    return target.x + target.w / 2 - this.viewW / 2 + lookAhead;
  }

  #desiredY(target) {
    return target.y + target.h / 2 - this.viewH * 0.58;
  }

  #clamp() {
    const maxX = Math.max(0, this.worldW - this.viewW);
    const maxY = Math.max(0, this.worldH - this.viewH);
    this.x = Math.min(Math.max(this.x, 0), maxX);
    this.y = Math.min(Math.max(this.y, 0), maxY);
  }
}
