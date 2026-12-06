// ---- Viewport (logical resolution; CSS scales the canvas) ----
export const VIEW_W = 960;
export const VIEW_H = 540;

// ---- Engine ----
export const FIXED_STEP = 1 / 120;   // physics step (seconds)
export const MAX_FRAME_TIME = 0.25;  // clamp after tab-switch / lag spikes

// ---- Physics (pixels, seconds) ----
export const GRAVITY = 2200;
export const TERMINAL_VELOCITY = 1100;

// ---- Player ----
export const PLAYER_W = 28;
export const PLAYER_H = 48;
export const MAX_RUN_SPEED = 320;
export const MOVE_ACCEL = 2400;
export const GROUND_FRICTION = 2800;
export const AIR_FRICTION = 700;
export const JUMP_VELOCITY = 850;          // peak height ≈ v² / (2g) ≈ 164px
export const JUMP_CUT_VELOCITY = 300;      // releasing jump early caps upward speed
export const COYOTE_TIME = 0.1;            // grace period after leaving a ledge
export const JUMP_BUFFER_TIME = 0.1;       // grace period for early jump presses

// ---- Sword ----
export const ATTACK_DURATION = 0.18;
export const ATTACK_COOLDOWN = 0.30;
export const ATTACK_W = 48;
export const ATTACK_H = 20;
export const ATTACK_OFFSET_Y = 14;         // from top of player
export const SKILL_ACTIVE_TIME = ATTACK_DURATION;
export const SKILL_COOLDOWN = 5;
export const SKILL_AOE_W = 212;
export const SKILL_AOE_H = 84;
export const ULTIMATE_COOLDOWN = 10;
export const SWORD_BEAM_SPEED = 850;
export const SWORD_BEAM_LIFE = 1.6;
export const SWORD_BEAM_W = 102;
export const SWORD_BEAM_H = 16;

// ---- Camera ----
export const CAMERA_SMOOTHING = 6;         // higher = snappier
export const CAMERA_LOOKAHEAD = 50;        // px ahead of facing direction
// ---- Player combat ----
export const PLAYER_MAX_HEALTH = 5;
export const PLAYER_INVULN_TIME = 1.0;     // i-frames after being hit
export const PLAYER_HURT_STUN = 0.2;       // input locked while knocked back
export const PLAYER_KNOCKBACK_X = 380;
export const PLAYER_KNOCKBACK_Y = 380;
export const SWORD_DAMAGE = 2;

// ---- Enemy ----
export const ENEMY_W = 32;
export const ENEMY_H = 32;
export const ENEMY_SPEED = 70;
export const ENEMY_HEALTH = 3;
export const ENEMY_CONTACT_DAMAGE = 1;
export const ENEMY_STUN_TIME = 0.25;
export const ENEMY_FLASH_TIME = 0.12;
export const ENEMY_KNOCKBACK_X = 260;
export const ENEMY_KNOCKBACK_Y = 300;
export const ENEMY_KNOCKBACK_FRICTION = 900;

// ---- Pickups ----
export const PICKUP_SIZE = 16;
export const PICKUP_COLLECT_DELAY = 0.25;    // dropped items can't be grabbed instantly
export const PICKUP_FRICTION = 500;          // horizontal slide-to-stop when landed
export const COIN_VALUE = 1;
export const HEALTH_PICKUP_HEAL = 1;

// ---- Enemy drops ----
export const ENEMY_DROP_COINS_MIN = 1;
export const ENEMY_DROP_COINS_MAX = 3;
export const ENEMY_HEALTH_DROP_CHANCE = 0.25;
export const DROP_POP_SPEED_X = 140;
export const DROP_POP_SPEED_Y = 420;

// ---- Checkpoints / respawn ----
export const CHECKPOINT_W = 24;
export const CHECKPOINT_H = 64;
export const RESPAWN_INVULN_TIME = 1.5;

// ---- Tile maps ----
export const TILE_SIZE = 30;          // 18 rows * 30 = 540 = VIEW_H
export const ONEWAY_THICKNESS = 16;   // one-way platforms are thin slabs at the top of their tile

// ---- Movement ----
export const DROP_THROUGH_TIME = 0.2;   // S drops through one-way platforms

// ---- Progression ----
export const XP_BASE = 30;              // XP needed for level 1 -> 2
export const XP_GROWTH = 20;            // each further level needs this much more
export const PERK_HEALTH_BONUS = 1;
export const PERK_ATTACK_BONUS = 1;

// ---- Projectiles ----
export const PROJECTILE_SIZE = 10;