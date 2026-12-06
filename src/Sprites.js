import { SpriteSheet } from './Animation.js';
import { assetUrl } from './utils.js';

/**
 * Procedural art for Walker, Shooter and Boss. Their sheets are drawn once at
 * startup onto offscreen canvases, with one row per animation and one column
 * per frame.
 *
 * Each draw function gets (ctx, animName, frameIndex) with the origin at the
 * frame's top-left. Art faces RIGHT and is centred horizontally; the feet sit on
 * the bottom edge, which Animator.drawFor() aligns with the hitbox bottom.
 */

/** Filled rectangle on whole pixels, so the art stays crisp. */
function px(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ----------------------------------------------------------- Walker ----

function drawWalker(ctx, anim, f) {
  const walking = anim === 'walk';
  const squash = walking && f % 2 === 1 ? 1 : 0;
  const step = walking ? [-3, 0, 3, 0][f] : 0;

  // Feet
  px(ctx, '#7f1d1d', 9 + step, 30, 8, 6);
  px(ctx, '#7f1d1d', 23 - step, 30, 8, 6);

  // Body, rounded top, highlight
  px(ctx, '#dc2626', 6, 12 + squash, 28, 20 - squash);
  px(ctx, '#dc2626', 9, 8 + squash, 22, 4);
  px(ctx, '#ef4444', 9, 12 + squash, 22, 3);

  // Horns
  px(ctx, '#fca5a5', 10, 4 + squash, 3, 5);
  px(ctx, '#fca5a5', 27, 4 + squash, 3, 5);

  // Face (looks right)
  if (anim === 'hurt') {
    px(ctx, '#ffffff', 19, 17, 9, 2);
    px(ctx, '#450a0a', 19, 13, 10, 2);
  } else {
    px(ctx, '#ffffff', 20, 15 + squash, 8, 6);
    px(ctx, '#111111', 24, 17 + squash, 4, 4);
    px(ctx, '#450a0a', 19, 13 + squash, 10, 2);
  }
}

// ---------------------------------------------------------- Shooter ----

function drawShooter(ctx, anim, f) {
  const bob = anim === 'idle' ? f : 0;
  const glow = anim === 'windup';

  // Robe
  px(ctx, '#6d28d9', 12, 22, 24, 30);
  px(ctx, '#8b5cf6', 16, 24, 4, 22);
  px(ctx, '#5b21b6', 12, 46, 24, 6);

  // Hat (stepped)
  px(ctx, '#4c1d95', 20, 2 + bob, 8, 4);
  px(ctx, '#4c1d95', 17, 6 + bob, 14, 4);
  px(ctx, '#4c1d95', 14, 10 + bob, 20, 5);

  // Face + eye
  px(ctx, '#111827', 22, 15 + bob, 12, 8);
  if (anim === 'hurt') px(ctx, '#ffffff', 28, 18 + bob, 4, 1);
  else px(ctx, '#facc15', 28, 17 + bob, 4, 3);

  // Arm + orb (the projectile leaves from the orb)
  px(ctx, '#6d28d9', 30, 22, 8, 5);
  if (glow) {
    px(ctx, f ? '#fde047' : '#fef9c3', 36, 19, 10, 10);
    px(ctx, '#ffffff', 39, 22, 4, 4);
  } else {
    px(ctx, '#a78bfa', 38, 21, 6, 6);
  }
}

// ------------------------------------------------------------- Boss ----

function drawBoss(ctx, anim, f) {
  let bob = 0;
  let crouch = 0;
  let lean = 0;
  let spread = 0;
  let armY = 44;       // how low the arms hang
  let raised = false;  // arms above the head
  let mouth = false;
  let eye = '#f87171';

  switch (anim) {
    case 'idle':   bob = f; break;
    case 'charge': lean = 6; spread = f ? 6 : -6; armY = 50; break;
    case 'windup': crouch = 6; raised = true; break;
    case 'jump':   raised = true; spread = -4; break;
    case 'slam':   crouch = 4; armY = 58; break;
    case 'roar':   mouth = true; armY = 30; bob = f; break;
    case 'hurt':   lean = -6; eye = '#ffffff'; break;
  }

  const t = bob + crouch; // vertical offset of the upper body

  // Legs
  px(ctx, '#3f3f46', 38 + spread, 84 + crouch, 22, 28 - crouch);
  px(ctx, '#52525b', 72 - spread, 84 + crouch, 22, 28 - crouch);

  // Back arm + fist
  if (raised) {
    px(ctx, '#52525b', 18 + lean, 6, 16, 40);
    px(ctx, '#71717a', 14 + lean, 0, 26, 18);
  } else {
    px(ctx, '#52525b', 18 + lean, armY + t, 16, 34);
    px(ctx, '#71717a', 14 + lean, armY + 30 + t, 26, 22);
  }

  // Torso, chest plate, glowing core
  px(ctx, '#52525b', 30 + lean, 32 + t, 68, 54 - crouch);
  px(ctx, '#3f3f46', 40 + lean, 40 + t, 48, 30);
  px(ctx, eye, 58 + lean, 50 + t, 12, 12);

  // Shoulders
  px(ctx, '#71717a', 24 + lean, 28 + t, 24, 14);
  px(ctx, '#71717a', 80 + lean, 28 + t, 24, 14);

  // Head, horns, eyes, mouth
  px(ctx, '#71717a', 48 + lean, 10 + t, 36, 28);
  px(ctx, '#e5e7eb', 44 + lean, 2 + t, 6, 12);
  px(ctx, '#e5e7eb', 82 + lean, 2 + t, 6, 12);
  px(ctx, eye, 54 + lean, 20 + t, 8, 6);
  px(ctx, eye, 70 + lean, 20 + t, 10, 6);
  px(ctx, '#18181b', 62 + lean, mouth ? 30 + t : 31 + t, 18, mouth ? 6 : 2);

  // Front arm + fist
  if (raised) {
    px(ctx, '#71717a', 94 + lean, 6, 16, 40);
    px(ctx, '#a1a1aa', 90 + lean, 0, 26, 18);
  } else {
    px(ctx, '#71717a', 94 + lean, armY + t, 16, 34);
    px(ctx, '#a1a1aa', 92 + lean, armY + 30 + t, 26, 22);
  }
}

// --------------------------------------------------------- Registry ----

/**
 * Procedural sheet layouts. The Enemy / Boss classes look sheets up by type.
 */
const SPRITE_DEFS = {
  walker: {
    frameW: 40, frameH: 36, draw: drawWalker,
    anims: { walk: { frames: 4, fps: 8 }, hurt: { frames: 1 } },
  },
  shooter: {
    frameW: 44, frameH: 52, draw: drawShooter,
    anims: {
      idle:   { frames: 2, fps: 2 },
      windup: { frames: 2, fps: 14 },
      hurt:   { frames: 1 },
    },
  },
  boss: {
    frameW: 128, frameH: 112, draw: drawBoss,
    anims: {
      idle:   { frames: 2, fps: 3 },
      charge: { frames: 2, fps: 10 },
      windup: { frames: 1 },
      jump:   { frames: 1 },
      slam:   { frames: 1 },
      roar:   { frames: 2, fps: 6 },
      hurt:   { frames: 1 },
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

const PLAYER_ANIMS = {
  idle:   { file: 'player_idle.png', frames: 2, fps: 3 },
  run:    { file: 'player_run.png', frames: 4, fps: 11 },
  jump:   { file: 'player_jump.png', frames: 1 },
  fall:   { file: 'player_fall.png', frames: 1 },
  attack: { file: 'player_attack.png', frames: 3, loop: false },
  skill:  { file: 'skills.png', frames: 1, sourceFrames: 2, startFrame: 1, loop: false },
  ultimate: { file: 'skills.png', frames: 1, sourceFrames: 2, startFrame: 0, loop: false },
  hurt:   { file: 'player_hurt.png', frames: 1 },
};
const PLAYER_FRAME_W = 96;
const PLAYER_FRAME_H = 64;
const JUMPER_FRAME_W = 40;
const JUMPER_FRAME_H = 40;
const UNDEAD_KNIGHT_FRAME_W = 72;
const UNDEAD_KNIGHT_FRAME_H = 64;
const UNDEAD_KNIGHT_FRAMES = 8;
const HOODED_MAGE_FRAME_W = 64;
const HOODED_MAGE_FRAME_H = 64;
const ARMORED_DEMON_FRAME_W = 128;
const ARMORED_DEMON_FRAME_H = 112;
const ARCANE_WIZARD_FRAME_W = 96;
const ARCANE_WIZARD_FRAME_H = 96;
const SHOP_ITEM_FRAME_SIZE = 512;
const SHOP_ITEM_FRAMES = {
  coin: [0, 0],
  potion: [512, 0],
  armor: [0, 512],
  sword: [512, 512],
};
const PORTAL_FRAME_W = 704;
const PORTAL_FRAME_H = 768;
const BLOOD_SLIME_FRAME_W = 56;
const BLOOD_SLIME_FRAME_H = 44;
const SKELETON_FRAME_W = 48;
const SKELETON_FRAME_H = 64;
const SKELETON_KING_FRAME_W = 96;
const SKELETON_KING_FRAME_H = 96;
let shopItemsImage = null;
let portalsImage = null;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`[Sprites] failed to load ${src}`));
    image.src = src;
  });
}

/** Load the four transparent shop-item icons. */
export async function loadShopItemsSheet() {
  if (shopItemsImage) return;

  const image = await loadImage(assetUrl('Shop_items.png'));
  if (image.width !== 1024 || image.height !== 1024) {
    throw new Error(
      `[Sprites] unexpected dimensions for Shop_items.png: ${image.width}x${image.height}; expected 1024x1024`
    );
  }
  shopItemsImage = image;
}

/** Draw a named shop-item frame into the requested destination rectangle. */
export function drawShopItem(ctx, name, x, y, w, h) {
  if (!shopItemsImage) {
    throw new Error('[Sprites] loadShopItemsSheet() must complete before drawing shop items');
  }
  const source = SHOP_ITEM_FRAMES[name];
  if (!source) throw new Error(`[Sprites] no shop item named "${name}"`);
  ctx.drawImage(
    shopItemsImage,
    source[0], source[1], SHOP_ITEM_FRAME_SIZE, SHOP_ITEM_FRAME_SIZE,
    x, y, w, h
  );
}

/** Load the closed/open portal frames. */
export async function loadPortalsSheet() {
  if (portalsImage) return;

  const image = await loadImage(assetUrl('portals.png'));
  if (image.width !== PORTAL_FRAME_W * 2 || image.height !== PORTAL_FRAME_H) {
    throw new Error(
      `[Sprites] unexpected dimensions for portals.png: ${image.width}x${image.height}; expected ${PORTAL_FRAME_W * 2}x${PORTAL_FRAME_H}`
    );
  }
  portalsImage = image;
}

/** Draw the closed (left) or open (right) portal frame. */
export function drawPortalFrame(ctx, open, x, y, w, h) {
  if (!portalsImage) {
    throw new Error('[Sprites] loadPortalsSheet() must complete before drawing portals');
  }
  ctx.drawImage(
    portalsImage,
    open ? PORTAL_FRAME_W : 0, 0, PORTAL_FRAME_W, PORTAL_FRAME_H,
    x, y, w, h
  );
}

/** Normalize the Cinder Knight's seven-row animation sheet to fixed frames. */
export async function loadSkeletonKingSheet() {
  if (cache.has('skeletonBoss')) return;

  const image = await loadImage(assetUrl('skeliton_king_frames.png'));
  if (image.width !== 784 || image.height !== 1360) {
    throw new Error(
      `[Sprites] unexpected dimensions for skeliton_king_frames.png: ${image.width}x${image.height}; expected 784x1360`
    );
  }

  const frameCount = 4;
  const rowCount = 7;
  const sourceFrameW = image.width / frameCount;
  const sourceFrameH = image.height / rowCount;
  const canvas = document.createElement('canvas');
  canvas.width = SKELETON_KING_FRAME_W * frameCount;
  canvas.height = SKELETON_KING_FRAME_H * rowCount;
  const ctx = canvas.getContext('2d');

  for (let row = 0; row < rowCount; row++) {
    for (let frame = 0; frame < frameCount; frame++) {
      ctx.drawImage(
        image,
        frame * sourceFrameW, row * sourceFrameH, sourceFrameW, sourceFrameH,
        frame * SKELETON_KING_FRAME_W, row * SKELETON_KING_FRAME_H,
        SKELETON_KING_FRAME_W, SKELETON_KING_FRAME_H
      );
    }
  }

  const rowAnim = (row, fps, loop = true) => ({
    row, frames: frameCount, fps, loop,
  });
  cache.set('skeletonBoss', new SpriteSheet(canvas, SKELETON_KING_FRAME_W, SKELETON_KING_FRAME_H, {
    idle: rowAnim(0, 3),
    walk: rowAnim(1, 8),
    fireWindup: rowAnim(2, 8),
    fireCast: rowAnim(3, 12, false),
    meleeWindup: rowAnim(2, 6),
    melee: rowAnim(4, 16, false),
    summonWindup: rowAnim(5, 5),
    summon: rowAnim(5, 10, false),
    hurt: rowAnim(6, 8, false),
    chargeWindup: rowAnim(2, 6),
    charge: rowAnim(1, 12),
    phase2: rowAnim(3, 12),
  }));
}

/** Normalize the four-row skeleton sheet into fixed-size animation frames. */
export async function loadSkeletonSheet() {
  if (cache.has('skeleton')) return;

  const image = await loadImage(assetUrl('Skelitons_sol.png'));
  if (image.width !== 896 || image.height !== 1200) {
    throw new Error(
      `[Sprites] unexpected dimensions for Skelitons_sol.png: ${image.width}x${image.height}; expected 896x1200`
    );
  }

  const frameCount = 4;
  const rowCount = 4;
  const sourceFrameW = image.width / frameCount;
  const sourceFrameH = image.height / rowCount;
  const canvas = document.createElement('canvas');
  canvas.width = SKELETON_FRAME_W * frameCount;
  canvas.height = SKELETON_FRAME_H * rowCount;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (let row = 0; row < rowCount; row++) {
    for (let frame = 0; frame < frameCount; frame++) {
      ctx.drawImage(
        image,
        frame * sourceFrameW, row * sourceFrameH, sourceFrameW, sourceFrameH,
        frame * SKELETON_FRAME_W, row * SKELETON_FRAME_H,
        SKELETON_FRAME_W, SKELETON_FRAME_H
      );
    }
  }

  cache.set('skeleton', new SpriteSheet(canvas, SKELETON_FRAME_W, SKELETON_FRAME_H, {
    walk: { row: 0, frames: 4, fps: 8 },
    windup: { row: 1, frames: 4, fps: 8, loop: false },
    swing: { row: 2, frames: 4, fps: 24, loop: false },
    hurt: { row: 3, frames: 4, fps: 16, loop: false },
  }));
}

/** Normalize the two-row blood slime sheet, skipping its divider lines. */
export async function loadBloodSlimeSheet() {
  if (cache.has('slime')) return;

  const image = await loadImage(assetUrl('red_slime.png'));
  if (image.width !== 1168 || image.height !== 912) {
    throw new Error(
      `[Sprites] unexpected dimensions for red_slime.png: ${image.width}x${image.height}; expected 1168x912`
    );
  }

  const frameCount = 2;
  const rowCount = 2;
  const sourceFrameW = 580;
  const sourceFrameH = 452;
  const gutterX = 8;
  const gutterY = 8;
  const canvas = document.createElement('canvas');
  canvas.width = BLOOD_SLIME_FRAME_W * frameCount;
  canvas.height = BLOOD_SLIME_FRAME_H * rowCount;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  for (let row = 0; row < rowCount; row++) {
    for (let frame = 0; frame < frameCount; frame++) {
      ctx.drawImage(
        image,
        frame * (sourceFrameW + gutterX),
        row * (sourceFrameH + gutterY),
        sourceFrameW,
        sourceFrameH,
        frame * BLOOD_SLIME_FRAME_W,
        row * BLOOD_SLIME_FRAME_H,
        BLOOD_SLIME_FRAME_W,
        BLOOD_SLIME_FRAME_H
      );
    }
  }

  cache.set('slime', new SpriteSheet(canvas, BLOOD_SLIME_FRAME_W, BLOOD_SLIME_FRAME_H, {
    idle: { row: 0, frames: 2, fps: 3 },
    air: { row: 1, frames: 2, fps: 6 },
  }));
}

/** Load the real player strips and combine them into the Animator's row layout. */
export async function loadPlayerSheet() {
  if (cache.has('player')) return;

  const entries = Object.entries(PLAYER_ANIMS);
  const images = await Promise.all(
    entries.map(([, anim]) => loadImage(assetUrl(anim.file)))
  );
  const maxFrames = Math.max(...entries.map(([, anim]) => anim.frames));
  const canvas = document.createElement('canvas');
  canvas.width = PLAYER_FRAME_W * maxFrames;
  canvas.height = PLAYER_FRAME_H * entries.length;
  const ctx = canvas.getContext('2d');
  const anims = {};

  entries.forEach(([name, anim], row) => {
    const image = images[row];
    const sourceFrames = anim.sourceFrames ?? anim.frames;
    if (image.width !== PLAYER_FRAME_W * sourceFrames || image.height !== PLAYER_FRAME_H) {
      throw new Error(`[Sprites] unexpected dimensions for ${anim.file}: ${image.width}x${image.height}`);
    }

    ctx.drawImage(
      image,
      PLAYER_FRAME_W * (anim.startFrame ?? 0), 0,
      PLAYER_FRAME_W * anim.frames, PLAYER_FRAME_H,
      0, row * PLAYER_FRAME_H,
      PLAYER_FRAME_W * anim.frames, PLAYER_FRAME_H
    );
    anims[name] = { row, frames: anim.frames, fps: anim.fps ?? 8, loop: anim.loop ?? true };
  });

  cache.set('player', new SpriteSheet(canvas, PLAYER_FRAME_W, PLAYER_FRAME_H, anims));
}

/** Load the horizontal Jumper strip and expose each source frame as an animation. */
export async function loadJumperSheet() {
  if (cache.has('jumper')) return;

  const image = await loadImage(assetUrl('jumper_sheet.png'));
  if (image.width !== JUMPER_FRAME_W * 4 || image.height !== JUMPER_FRAME_H) {
    throw new Error(
      `[Sprites] unexpected dimensions for jumper_sheet.png: ${image.width}x${image.height}; expected 160x40`
    );
  }

  const anims = {
    idle:   { frames: 1, fps: 8, loop: true, row: 0, startFrame: 0 },
    windup: { frames: 1, fps: 8, loop: true, row: 0, startFrame: 1 },
    air:    { frames: 1, fps: 8, loop: true, row: 0, startFrame: 2 },
    land:   { frames: 1, fps: 8, loop: true, row: 0, startFrame: 3 },
    hurt:   { frames: 1, fps: 8, loop: true, row: 0, startFrame: 0 },
  };
  cache.set('jumper', new SpriteSheet(image, JUMPER_FRAME_W, JUMPER_FRAME_H, anims));
}

/** Load the Undead Knight walking strip and normalize it into game-sized frames. */
export async function loadUndeadKnightSheet() {
  if (cache.has('walker')) return;

  const image = await loadImage(assetUrl('Undead Knight.png'));
  if (image.width !== 2172 || image.height !== 724) {
    throw new Error(
      `[Sprites] unexpected dimensions for Undead Knight.png: ${image.width}x${image.height}; expected 2172x724`
    );
  }

  const canvas = document.createElement('canvas');
  canvas.width = UNDEAD_KNIGHT_FRAME_W * UNDEAD_KNIGHT_FRAMES;
  canvas.height = UNDEAD_KNIGHT_FRAME_H * 2;
  const ctx = canvas.getContext('2d');
  const sourceFrameW = image.width / UNDEAD_KNIGHT_FRAMES;
  const sourceCropY = 178;
  const sourceCropH = 368;
  const commonScale = (UNDEAD_KNIGHT_FRAME_H - 2) / sourceCropH;

  for (let frame = 0; frame < UNDEAD_KNIGHT_FRAMES; frame++) {
    const left = Math.floor(frame * sourceFrameW);
    const right = Math.ceil((frame + 1) * sourceFrameW);
    const drawW = (right - left) * commonScale;
    const drawH = sourceCropH * commonScale;
    const drawX = frame * UNDEAD_KNIGHT_FRAME_W
      + (UNDEAD_KNIGHT_FRAME_W - drawW) / 2;
    const drawY = UNDEAD_KNIGHT_FRAME_H - drawH;

    ctx.drawImage(
      image,
      left, sourceCropY, right - left, sourceCropH,
      drawX, drawY, drawW, drawH
    );
  }

  ctx.drawImage(
    canvas,
    0, 0, UNDEAD_KNIGHT_FRAME_W, UNDEAD_KNIGHT_FRAME_H,
    0, UNDEAD_KNIGHT_FRAME_H, UNDEAD_KNIGHT_FRAME_W, UNDEAD_KNIGHT_FRAME_H
  );

  const anims = {
    walk: { row: 0, frames: UNDEAD_KNIGHT_FRAMES, fps: 8, loop: true },
    hurt: { row: 1, frames: 1, fps: 8, loop: true },
  };
  cache.set('walker', new SpriteSheet(canvas, UNDEAD_KNIGHT_FRAME_W, UNDEAD_KNIGHT_FRAME_H, anims));
}

/** Pack the irregular Hooded Mage pose sheet into fixed-size animation rows. */
export async function loadHoodedMageSheet() {
  if (cache.has('shooter')) return;

  const image = await loadImage(assetUrl('Hooded Mage.png'));
  if (image.width !== 1536 || image.height !== 1024) {
    throw new Error(
      `[Sprites] unexpected dimensions for Hooded Mage.png: ${image.width}x${image.height}; expected 1536x1024`
    );
  }

  const rows = [
    {
      name: 'idle',
      frames: [[224, 6, 368, 156], [424, 4, 565, 156]],
      fps: 2,
    },
    {
      name: 'windup',
      frames: [[225, 177, 363, 313], [430, 160, 553, 313]],
      fps: 8,
    },
    {
      name: 'hurt',
      frames: [[240, 330, 381, 461]],
      fps: 8,
    },
    {
      name: 'cast',
      frames: [[225, 482, 395, 604], [428, 480, 606, 604]],
      fps: 10,
    },
  ];
  const canvas = document.createElement('canvas');
  canvas.width = HOODED_MAGE_FRAME_W * 2;
  canvas.height = HOODED_MAGE_FRAME_H * rows.length;
  const ctx = canvas.getContext('2d');
  const sourceCropW = 200;
  const sourceCropH = 160;
  const scale = HOODED_MAGE_FRAME_W / sourceCropW;

  rows.forEach((row, rowIndex) => {
    row.frames.forEach(([minX, minY, maxX, maxY], frameIndex) => {
      const centerX = (minX + maxX) / 2;
      const cropX = Math.round(centerX - sourceCropW / 2);
      const cropY = Math.max(0, maxY + 5 - sourceCropH);
      const drawH = sourceCropH * scale;
      ctx.drawImage(
        image,
        cropX, cropY, sourceCropW, sourceCropH,
        frameIndex * HOODED_MAGE_FRAME_W,
        rowIndex * HOODED_MAGE_FRAME_H + HOODED_MAGE_FRAME_H - drawH,
        HOODED_MAGE_FRAME_W, drawH
      );
    });
  });

  const anims = {};
  rows.forEach((row, rowIndex) => {
    anims[row.name] = {
      row: rowIndex,
      frames: row.frames.length,
      fps: row.fps,
      loop: true,
    };
  });
  cache.set(
    'shooter',
    new SpriteSheet(canvas, HOODED_MAGE_FRAME_W, HOODED_MAGE_FRAME_H, anims)
  );
}

/** Pack the Armored Demon pose sheet into the Warden's fixed animation rows. */
export async function loadArmoredDemonSheet() {
  if (cache.has('boss')) return;

  const image = await loadImage(assetUrl('Armored Demon.png'));
  if (image.width !== 827 || image.height !== 1902) {
    throw new Error(
      `[Sprites] unexpected dimensions for Armored Demon.png: ${image.width}x${image.height}; expected 827x1902`
    );
  }

  const rows = [
    {
      name: 'idle',
      frames: [[125, 5, 324, 264], [464, 5, 665, 264]],
      fps: 3,
    },
    {
      name: 'charge',
      frames: [[106, 294, 377, 498], [439, 296, 719, 497]],
      fps: 10,
    },
    {
      name: 'windup',
      frames: [[124, 521, 371, 755]],
    },
    {
      name: 'jump',
      frames: [[118, 764, 387, 1004]],
    },
    {
      name: 'slam',
      frames: [[105, 1028, 386, 1246]],
    },
    {
      name: 'roar',
      frames: [[106, 1266, 374, 1514], [454, 1265, 718, 1515]],
      fps: 6,
    },
    {
      name: 'hurt',
      frames: [[109, 1547, 355, 1798]],
    },
  ];
  const canvas = document.createElement('canvas');
  canvas.width = ARMORED_DEMON_FRAME_W * 2;
  canvas.height = ARMORED_DEMON_FRAME_H * rows.length;
  const ctx = canvas.getContext('2d');
  const sourceCropW = 300;
  const maxCropH = Math.max(
    ...rows.flatMap(({ frames }) => frames.map(([, minY, , maxY]) => maxY - minY + 5))
  );
  const scale = (ARMORED_DEMON_FRAME_H - 8) / maxCropH;
  const drawW = sourceCropW * scale;

  rows.forEach((row, rowIndex) => {
    row.frames.forEach(([minX, minY, maxX, maxY], frameIndex) => {
      const centerX = (minX + maxX) / 2;
      const cropX = Math.round(centerX - sourceCropW / 2);
      const cropY = Math.max(0, minY - 2);
      const cropBottom = Math.min(image.height, maxY + 3);
      const cropH = cropBottom - cropY;
      const drawH = cropH * scale;
      ctx.drawImage(
        image,
        cropX, cropY, sourceCropW, cropH,
        frameIndex * ARMORED_DEMON_FRAME_W + (ARMORED_DEMON_FRAME_W - drawW) / 2,
        rowIndex * ARMORED_DEMON_FRAME_H + ARMORED_DEMON_FRAME_H - drawH,
        drawW, drawH
      );
    });
  });

  const anims = {};
  rows.forEach((row, rowIndex) => {
    anims[row.name] = {
      row: rowIndex,
      frames: row.frames.length,
      fps: row.fps ?? 8,
      loop: true,
    };
  });
  cache.set(
    'boss',
    new SpriteSheet(canvas, ARMORED_DEMON_FRAME_W, ARMORED_DEMON_FRAME_H, anims)
  );
}

/** Normalize the five Arcane Wizard pose frames into fixed-size animation rows. */
export async function loadArcaneWizardSheet() {
  if (cache.has('mage')) return;

  const image = await loadImage(assetUrl('Arcane Wizard.png'));
  if (image.width !== 1024 || image.height !== 1536) {
    throw new Error(
      `[Sprites] unexpected dimensions for Arcane Wizard.png: ${image.width}x${image.height}; expected 1024x1536`
    );
  }

  const sourceFrameW = 512;
  const sourceFrameH = 512;
  const rows = [
    { name: 'idle', frames: [[0, 0], [512, 0]], fps: 3 },
    { name: 'cast', frames: [[0, 512], [512, 512]], fps: 8 },
    { name: 'hurt', frames: [[0, 1024]], fps: 8 },
  ];
  const canvas = document.createElement('canvas');
  canvas.width = ARCANE_WIZARD_FRAME_W * 2;
  canvas.height = ARCANE_WIZARD_FRAME_H * rows.length;
  const ctx = canvas.getContext('2d');

  rows.forEach((row, rowIndex) => {
    row.frames.forEach(([sourceX, sourceY], frameIndex) => {
      ctx.drawImage(
        image,
        sourceX, sourceY, sourceFrameW, sourceFrameH,
        frameIndex * ARCANE_WIZARD_FRAME_W,
        rowIndex * ARCANE_WIZARD_FRAME_H,
        ARCANE_WIZARD_FRAME_W, ARCANE_WIZARD_FRAME_H
      );
    });
  });

  const anims = {};
  rows.forEach((row, rowIndex) => {
    anims[row.name] = {
      row: rowIndex,
      frames: row.frames.length,
      fps: row.fps,
      loop: true,
    };
  });
  cache.set(
    'mage',
    new SpriteSheet(canvas, ARCANE_WIZARD_FRAME_W, ARCANE_WIZARD_FRAME_H, anims)
  );
}

/** Sheets are built lazily, once, and shared by every entity of that type. */
export function getSheet(name) {
  let sheet = cache.get(name);
  if (!sheet) {
    if (name === 'player') {
      throw new Error('[Sprites] loadPlayerSheet() must complete before creating the player');
    }
    if (name === 'jumper') {
      throw new Error('[Sprites] loadJumperSheet() must complete before creating a Jumper');
    }
    if (name === 'walker') {
      throw new Error('[Sprites] loadUndeadKnightSheet() must complete before creating a Walker');
    }
    if (name === 'shooter') {
      throw new Error('[Sprites] loadHoodedMageSheet() must complete before creating a Shooter');
    }
    if (name === 'boss') {
      throw new Error('[Sprites] loadArmoredDemonSheet() must complete before creating the Warden');
    }
    if (name === 'skeletonBoss') {
      throw new Error('[Sprites] loadSkeletonKingSheet() must complete before creating the Cinder Knight');
    }
    if (name === 'skeleton') {
      throw new Error('[Sprites] loadSkeletonSheet() must complete before creating a Skeleton');
    }
    if (name === 'slime') {
      throw new Error('[Sprites] loadBloodSlimeSheet() must complete before creating a Blood Slime');
    }
    if (name === 'mage') {
      throw new Error('[Sprites] loadArcaneWizardSheet() must complete before creating the Archmage');
    }
    const def = SPRITE_DEFS[name];
    if (!def) throw new Error(`[Sprites] no sprite sheet named "${name}"`);
    sheet = buildSheet(def);
    cache.set(name, sheet);
  }
  return sheet;
}