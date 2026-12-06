import { SpriteSheet } from './Animation.js';

/**
 * Procedural placeholder art for the stage 4+ enemies (skeleton and mage).
 * Same sheet layout as Sprites.js: one row per animation, one column per frame,
 * art faces RIGHT, feet on the bottom edge. Replace these with real PNG art later.
 */

function px(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// --------------------------------------------------------------- Skeleton ----

function drawSkeleton(ctx, anim, f) {
  const cx = 36;
  const step = anim === 'walk' ? [-4, 0, 4, 0][f] : 0;
  const bob = anim === 'walk' && f % 2 === 1 ? 1 : 0;
  const lean = anim === 'hurt' ? -4 : 0;
  const sword = { walk: 40, windup: -100, swing: 0, hurt: -60 }[anim] ?? 40; // degrees

  // Legs + feet
  px(ctx, '#d1d5db', cx - 7 + step, 36, 4, 20);
  px(ctx, '#e5e7eb', cx + 3 - step, 36, 4, 20);
  px(ctx, '#9ca3af', cx - 9 + step, 54, 8, 2);
  px(ctx, '#9ca3af', cx + 1 - step, 54, 8, 2);

  // Pelvis, spine, ribcage with dark gaps
  px(ctx, '#e5e7eb', cx - 7 + lean, 32 + bob, 14, 5);
  px(ctx, '#9ca3af', cx - 1 + lean, 22 + bob, 3, 10);
  px(ctx, '#e5e7eb', cx - 8 + lean, 18 + bob, 16, 14);
  for (let i = 0; i < 3; i++) px(ctx, '#4b5563', cx - 6 + lean, 21 + i * 4 + bob, 12, 1);

  // Skull, eye sockets with glowing pupils, jaw
  px(ctx, '#f3f4f6', cx - 7 + lean, 6 + bob, 14, 12);
  px(ctx, '#f3f4f6', cx - 5 + lean, 17 + bob, 10, 3);
  px(ctx, '#111827', cx - 4 + lean, 10 + bob, 4, 4);
  px(ctx, '#111827', cx + 2 + lean, 10 + bob, 4, 4);
  px(ctx, '#ef4444', cx + 3 + lean, 11 + bob, 2, 2);

  // Arm + sword, rotated around the hand
  px(ctx, '#e5e7eb', cx + 6 + lean, 22 + bob, 8, 3);
  ctx.save();
  ctx.translate(cx + 13 + lean, 24 + bob);
  ctx.rotate((sword * Math.PI) / 180);
  px(ctx, '#94a3b8', 2, -2, 26, 4);
  px(ctx, '#e2e8f0', 4, -2, 22, 1);
  px(ctx, '#a16207', 1, -4, 3, 8);
  px(ctx, '#78350f', -3, -1, 5, 3);
  ctx.restore();

  if (anim === 'swing') {
    ctx.globalAlpha = 0.4;
    px(ctx, '#ffffff', cx + 14, 14, 26, 20);
    ctx.globalAlpha = 1;
  }
}

// ------------------------------------------------------------------- Mage ----

function drawMage(ctx, anim, f) {
  const bob = anim === 'idle' ? f : 0;
  const cast = anim === 'cast';
  const hurt = anim === 'hurt';
  const lean = hurt ? -3 : 0;

  // Robe with gold trim
  px(ctx, '#4c1d95', 20 + lean, 34 + bob, 24, 38 - bob);
  px(ctx, '#5b21b6', 17 + lean, 54, 30, 18);
  px(ctx, '#facc15', 17 + lean, 62, 30, 2);
  px(ctx, '#6d28d9', 28 + lean, 36 + bob, 3, 26);

  // Back arm, beard, face
  px(ctx, '#4c1d95', 15 + lean, 44 + bob, 7, 10);
  px(ctx, '#e5e7eb', 25 + lean, 34 + bob, 14, 12);
  px(ctx, '#d1d5db', 28 + lean, 44 + bob, 8, 4);
  px(ctx, '#fcd9b6', 25 + lean, 26 + bob, 14, 9);
  px(ctx, hurt ? '#ffffff' : '#111827', 33 + lean, 29 + bob, 3, hurt ? 1 : 3);

  // Wizard hat: brim, stacked cone, bent tip, gold band, star
  px(ctx, '#3b0764', 17 + lean, 23 + bob, 30, 4);
  px(ctx, '#4c1d95', 22 + lean, 17 + bob, 20, 6);
  px(ctx, '#4c1d95', 25 + lean, 11 + bob, 14, 6);
  px(ctx, '#4c1d95', 28 + lean, 5 + bob, 8, 6);
  px(ctx, '#4c1d95', 32 + lean, 1 + bob, 8, 4);
  px(ctx, '#facc15', 22 + lean, 21 + bob, 20, 2);
  px(ctx, '#fde047', 30 + lean, 14 + bob, 4, 4);

  // Front arm, staff and glowing orb (arms and staff rise when casting)
  px(ctx, '#4c1d95', 40 + lean, (cast ? 22 : 38) + bob, 8, 14);
  px(ctx, '#78350f', 47 + lean, (cast ? 6 : 20) + bob, 3, cast ? 54 : 46);
  if (cast) {
    ctx.globalAlpha = 0.35;
    px(ctx, '#67e8f9', 42 + lean, 0, 14, 14);
    ctx.globalAlpha = 1;
    px(ctx, f ? '#ffffff' : '#a5f3fc', 45 + lean, 2, 10, 10);
  } else {
    px(ctx, '#67e8f9', 45 + lean, 14 + bob, 8, 8);
  }
}

// --------------------------------------------------------------- Registry ----

const DEFS = {
  skeleton: {
    frameW: 72, frameH: 56, draw: drawSkeleton,
    anims: {
      walk:   { frames: 4, fps: 8 },
      windup: { frames: 1 },
      swing:  { frames: 1 },
      hurt:   { frames: 1 },
    },
  },
  mage: {
    frameW: 64, frameH: 72, draw: drawMage,
    anims: {
      idle: { frames: 2, fps: 3 },
      cast: { frames: 2, fps: 8 },
      hurt: { frames: 1 },
    },
  },
};

function buildSheet(def) {
  const names = Object.keys(def.anims);
  const maxFrames = Math.max(...names.map((n) => def.anims[n].frames));

  const canvas = document.createElement('canvas');
  canvas.width = def.frameW * maxFrames;
  canvas.height = def.frameH * names.length;
  const ctx = canvas.getContext('2d');

  const anims = {};
  names.forEach((name, row) => {
    const { frames, fps = 8, loop = true } = def.anims[name];
    anims[name] = { row, frames, fps, loop };

    for (let f = 0; f < frames; f++) {
      ctx.save();
      ctx.translate(f * def.frameW, row * def.frameH);
      ctx.beginPath();
      ctx.rect(0, 0, def.frameW, def.frameH); // art can never bleed into a neighbour frame
      ctx.clip();
      def.draw(ctx, name, f);
      ctx.restore();
    }
  });

  return new SpriteSheet(canvas, def.frameW, def.frameH, anims);
}

const cache = new Map();

export function getExtraSheet(name) {
  let sheet = cache.get(name);
  if (!sheet) {
    const def = DEFS[name];
    if (!def) throw new Error(`[SpritesExtra] no sprite sheet named "${name}"`);
    sheet = buildSheet(def);
    cache.set(name, sheet);
  }
  return sheet;
}
