import { parseLevel } from './LevelLoader.js';
import { TILE_SIZE, ONEWAY_THICKNESS } from './constants.js';
import { assetUrl } from './utils.js';

// Crop the transparent padding around the water in water1.png.
const WATER_SURFACE_SOURCE = { x: 299, y: 325, width: 602, height: 424 };

/** Runtime level container: geometry plus spawn data parsed from an ASCII map. */
export class World {
  constructor(levelRows, levelNumber = 1) {
    const level = parseLevel(levelRows, levelNumber);

    this.groundTexture = new Image();
    this.groundTexture.src = levelNumber >= 4
      ? assetUrl('stonepath.png')
      : assetUrl('dirt.png');
    this.undergroundTexture = levelNumber <= 3 ? new Image() : null;
    if (this.undergroundTexture) this.undergroundTexture.src = assetUrl('dirt2.png');
    this.waterSurfaceTexture = new Image();
    this.waterSurfaceTexture.src = assetUrl('water1.png');
    this.waterFillTexture = new Image();
    this.waterFillTexture.src = assetUrl('water2.png');

    this.width = level.width;
    this.height = level.height;
    this.waterPits = level.waterPits;
    this.spawn = level.spawn;
    this.solids = level.solids;           // block movement from every side (platforms included)
    this.oneWays = level.oneWays;         // only used if SOLID_PLATFORMS is false
    this.enemySpawns = level.enemySpawns;
    this.objectSpawns = level.objectSpawns;
    this.checkpointSpawns = level.checkpointSpawns;
    this.shopSpawns = level.shopSpawns;
    this.goalSpawn = level.goalSpawn;
  }

  /** True if the point lies inside any solid or one-way platform (ledge probes). */
  hasGroundAt(px, py) {
    const inside = (r) => px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
    return this.solids.some(inside) || this.oneWays.some(inside);
  }

  render(ctx, camera) {
    const left = camera.x;
    const right = camera.x + camera.viewW;
    const hasGroundTexture = this.groundTexture.complete && this.groundTexture.naturalWidth > 0;
    const hasUndergroundTexture = this.undergroundTexture?.complete && this.undergroundTexture.naturalWidth > 0;
    const hasWaterSurface = this.waterSurfaceTexture.complete && this.waterSurfaceTexture.naturalWidth > 0;
    const hasWaterFill = this.waterFillTexture.complete && this.waterFillTexture.naturalWidth > 0;

    for (const pit of this.waterPits) {
      if (pit.x + pit.w < left || pit.x > right) continue;

      const surfaceHeight = Math.min(TILE_SIZE, pit.h);
      let fillTop = pit.y;
      if (hasWaterSurface) {
        ctx.drawImage(
          this.waterSurfaceTexture,
          WATER_SURFACE_SOURCE.x, WATER_SURFACE_SOURCE.y,
          WATER_SURFACE_SOURCE.width, WATER_SURFACE_SOURCE.height,
          pit.x, pit.y, pit.w, surfaceHeight,
        );
        fillTop += surfaceHeight;
      }

      for (let y = fillTop; y < pit.y + pit.h; y += TILE_SIZE) {
        for (let x = pit.x; x < pit.x + pit.w; x += TILE_SIZE) {
          if (hasWaterFill) {
            ctx.drawImage(this.waterFillTexture, x, y, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = '#0784d8';
            ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          }
        }
      }
    }

    for (const s of this.solids) {
      if (s.x + s.w < left || s.x > right) continue; // cull off-screen
      if (hasGroundTexture) {
        for (let y = s.y; y < s.y + s.h; y += TILE_SIZE) {
          for (let x = s.x; x < s.x + s.w; x += TILE_SIZE) {
            const texture = hasUndergroundTexture && !s.kind && y > s.y
              ? this.undergroundTexture
              : this.groundTexture;
            ctx.drawImage(texture, x, y, TILE_SIZE, TILE_SIZE);
          }
        }
      } else {
        ctx.fillStyle = s.kind === 'platform' ? '#3f9b4b' : '#6b4a2b';
        ctx.fillRect(s.x, s.y, s.w, s.h);
      }
    }

    for (const p of this.oneWays) {
      if (p.x + p.w < left || p.x > right) continue;
      if (hasGroundTexture) {
        for (let x = p.x; x < p.x + p.w; x += TILE_SIZE) {
          ctx.drawImage(this.groundTexture, x, p.y, TILE_SIZE, ONEWAY_THICKNESS);
        }
      } else {
        ctx.fillStyle = '#3f9b4b';
        ctx.fillRect(p.x, p.y, p.w, p.h);
      }
    }
  }
}