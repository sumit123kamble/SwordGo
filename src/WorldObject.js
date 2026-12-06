import { assetUrl } from './utils.js';

const TILE_SIZE = 30;
const MAGENTA = (red, green, blue) =>
  red > 30 &&
  blue > 30 &&
  green < Math.min(red, blue) * 0.45 &&
  Math.abs(red - blue) < 90;

function loadSpriteSheet(src) {
  const sheet = document.createElement('canvas');
  const image = new Image();
  image.onload = () => {
    sheet.width = image.naturalWidth;
    sheet.height = image.naturalHeight;
    const context = sheet.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);

    const pixels = context.getImageData(0, 0, sheet.width, sheet.height);
    for (let i = 0; i < pixels.data.length; i += 4) {
      if (MAGENTA(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2])) {
        pixels.data[i + 3] = 0;
      }
    }
    context.putImageData(pixels, 0, 0);
  };
  image.onerror = () => console.error(`[WorldObject] Failed to load ${src}`);
  image.src = src;
  return sheet;
}

const GRASS_SHEET = loadSpriteSheet(assetUrl('new_objects.png'));
const POT_SHEET = loadSpriteSheet(assetUrl('loot_pot.png'));

const SOURCE_FRAMES = {
  grass: [
    { x: 0, y: 0, w: 419, h: 423 },
    { x: 421, y: 0, w: 422, h: 423 },
    { x: 846, y: 0, w: 418, h: 423 },
  ],
};
const POT_SOURCE_FRAME = { x: 300, y: 60, w: 744, h: 676 };

export class WorldObject {
  constructor({ type, x, y }) {
    this.type = type;
    this.x = x;
    this.y = y;
    this.w = TILE_SIZE;
    this.h = TILE_SIZE;
    this.health = type === 'pot' ? 2 : 1;
    this.lastHitId = -1;
    this.destroyed = false;
    this.destroyTimer = 0;
    this.grassFrame = Math.floor(Math.random() * SOURCE_FRAMES.grass.length);
  }

  takeHit(hitId, damage) {
    if (this.destroyed || this.lastHitId === hitId) return false;
    this.lastHitId = hitId;
    this.health -= damage;
    if (this.health <= 0) {
      this.destroyed = true;
      this.destroyTimer = 0.24;
    }
    return true;
  }

  update(dt) {
    if (this.destroyed) this.destroyTimer -= dt;
  }

  render(ctx) {
    if (this.type === 'grass') {
      const frame = SOURCE_FRAMES.grass[this.destroyed ? 2 : this.grassFrame];
      if (!GRASS_SHEET.width || !GRASS_SHEET.height) return;
      const drawSize = 48;
      ctx.drawImage(
        GRASS_SHEET,
        frame.x, frame.y, frame.w, frame.h,
        this.x - (drawSize - this.w) / 2,
        this.y + this.h - drawSize * 0.84,
        drawSize, drawSize,
      );
      return;
    }

    if (!POT_SHEET.width || !POT_SHEET.height) return;
    const drawW = 44;
    const drawH = 40;
    ctx.save();
    if (this.destroyed) ctx.globalAlpha = Math.max(0, this.destroyTimer / 0.24);
    ctx.drawImage(
      POT_SHEET,
      POT_SOURCE_FRAME.x, POT_SOURCE_FRAME.y, POT_SOURCE_FRAME.w, POT_SOURCE_FRAME.h,
      this.x + (this.w - drawW) / 2,
      this.y + this.h - drawH * 0.99,
      drawW, drawH,
    );
    ctx.restore();
  }
}
