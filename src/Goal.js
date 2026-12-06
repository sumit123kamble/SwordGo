import { drawPortalFrame } from './Sprites.js';

/** End-of-stage portal. Touching it completes the stage. */
export class Goal {
  /** cx = horizontal center of the goal tile, groundY = bottom edge of the tile. */
  constructor({ cx, groundY }) {
    this.w = 40;
    this.h = 90;
    this.x = cx - this.w / 2;
    this.y = groundY - this.h;
  }

  render(ctx) {
    const drawW = 100;
    const drawH = 110;
    drawPortalFrame(
      ctx,
      !this.locked,
      this.x + this.w / 2 - drawW / 2,
      this.y + this.h - drawH + 10,
      drawW,
      drawH
    );
  }
}