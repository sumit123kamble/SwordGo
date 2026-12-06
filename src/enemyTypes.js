/**
 * Enemy definitions. `ai` selects the behaviour:
 *   patrol / jump / shoot  -> Enemy.js
 *   boss                   -> Boss.js (the Obsidian Warden)
 *   slime                  -> Slime.js (splits when killed)
 *   skeleton               -> Skeleton.js (chases and swings a sword)
 *   mage                   -> Mage.js (the Archmage, teleports)
 */
export const ENEMY_TYPES = {
  walker: {
    ai: 'patrol',
    name: 'Undead Knight',
    w: 44, h: 64,
    health: 6, speed: 70,
    xp: 10, contactDamage: 1,
    color: '#dc2626',
  },
  jumper: {
    ai: 'jump',
    w: 30, h: 30,
    health: 5,
    speed: 200,            // horizontal speed of each leap
    jumpSpeed: 650,        // initial upward speed (peak ≈ 96px)
    cooldown: 1.1,         // seconds between leaps
    aggroRange: 320,       // horizontal detection distance
    aggroRangeY: 220,      // vertical detection distance
    xp: 15, contactDamage: 1,
    color: '#16a34a',
  },
  shooter: {
    ai: 'shoot',
    w: 28, h: 44,
    health: 4,
    range: 480, rangeY: 120,
    windup: 0.4,           // telegraph time before firing
    cooldown: 2.0,         // seconds between shots (measured from windup start)
    projectileSpeed: 280,
    projectileDamage: 1,
    xp: 20, contactDamage: 1,
    color: '#7c3aed',
  },
  boss: {
    ai: 'boss',
    name: 'Obsidian Warden',
    w: 88, h: 100,
    health: 60,
    xp: 150, contactDamage: 1,
    color: '#7f1d1d',
    chargeSpeed: 430,      // dash speed
    jumpSpeed: 950,        // slam leap (peak ≈ 205px)
    waveSpeed: 300,        // shockwave speed
    shotSpeed: 270,        // volley projectile speed
    stunTime: 1.1,         // vulnerable time after crashing into a wall
    phase2Speed: 1.3,      // speed multiplier at 50% health
  },

  // ---- New in stages 4+ ----
  slime: {
    ai: 'slime',
    name: 'Blood Slime',
    w: 44, h: 36,          // size of the BIG slime; medium and small are scaled down in Slime.js
    health: 8, xp: 8, contactDamage: 1,
    aggroRange: 340,
    color: '#b91c1c',
  },
  skeleton: {
    ai: 'skeleton',
    w: 26, h: 48,
    health: 8, xp: 18, contactDamage: 1,
    patrolSpeed: 60,
    chaseSpeed: 105,
    aggroRange: 280, aggroRangeY: 90,
    attackRange: 56,       // starts a swing when the player is this close
    windup: 0.4,           // telegraph before the swing
    swing: 0.15,           // how long the sword hurts
    cooldown: 0.9,
    reach: 40,             // sword hitbox length
    color: '#e5e7eb',
  },
  skeletonBoss: {
    ai: 'skeletonBoss',
    name: 'The Cinder Knight',
    w: 64, h: 86,
    health: 100,
    xp: 220, contactDamage: 1,
    color: '#f97316',
    fireSpeed: 340,
    chaseSpeed: 135,
    chargeSpeed: 520,
    chargeRange: 280,
    chargeCooldown: 5.5,
    meleeRange: 112,
    meleeReach: 54,
    meleeCooldown: 1.25,
    summonCooldown: 9,
    phase2Speed: 1.35,
  },
  mage: {
    ai: 'mage',
    name: 'The Archmage',
    w: 64, h: 96,
    health: 90,
    xp: 250, contactDamage: 1,
    color: '#7c3aed',
    phase2Speed: 1.3,      // speed multiplier at 50% health
  },
};

/** Level-map characters -> enemy type. Add a tile here and the loader picks it up. */
export const TILE_TO_ENEMY = {
  E: 'walker',
  J: 'jumper',
  S: 'shooter',
  B: 'boss',
  Z: 'slime',
  X: 'skeleton',
  R: 'skeletonBoss',
  W: 'mage',
};
