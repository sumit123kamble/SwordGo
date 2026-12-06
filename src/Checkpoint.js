import { CHECKPOINT_W, CHECKPOINT_H, PLAYER_W, PLAYER_H } from './constants.js';

/** A flag on the ground. Touching it sets the respawn point and heals. */
export class Checkpoint {
  constructor({ x, groundY }) {
    this.x = x;
    this.w = CHECKPOINT_W;
    this.h = CHECKPOINT_H;
    this.y = groundY - this.h;
    this.active = false;
  }

  /** Top-left position at which the player should respawn (standing on the ground). */
  get respawnPoint() {
    return {
      x: this.x + this.w / 2 - PLAYER_W / 2,
      y: this.y + this.h - PLAYER_H,
    };
  }

  render(ctx) {
    // Pole
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(this.x + this.w / 2 - 2, this.y, 4, this.h);
    // Flag: green when active, red otherwise
    ctx.fillStyle = this.active ? '#22c55e' : '#b91c1c';
    ctx.fillRect(this.x + this.w / 2 + 2, this.y + 4, 18, 14);
  }
}