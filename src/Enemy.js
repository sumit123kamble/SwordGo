import {
  GRAVITY, TERMINAL_VELOCITY,
  ENEMY_STUN_TIME, ENEMY_FLASH_TIME,
  ENEMY_KNOCKBACK_X, ENEMY_KNOCKBACK_Y, ENEMY_KNOCKBACK_FRICTION,
} from './constants.js';
import { ENEMY_TYPES } from './enemyTypes.js';
import { moveAndCollide } from './Physics.js';
import { approach } from './utils.js';
import { Animator } from './Animation.js';
import { getSheet } from './Sprites.js';

const JUMPER_GROUND_STOP = 1600; // how fast a landed jumper skids to a halt
const JUMPER_WINDUP_TIME = 0.25;
const JUMPER_LAND_TIME = 0.18;

/**
 * One class, several behaviours: stats and AI come from ENEMY_TYPES[type].
 * All types share gravity, collisions (moveAndCollide), knockback and the
 * swing-deduplicated damage handling.
 */
export class Enemy {
  constructor({ type = 'walker', x, y, patrolMin = -Infinity, patrolMax = Infinity }) {
    const def = ENEMY_TYPES[type];
    if (!def) throw new Error(`[Enemy] unknown type "${type}"`);

    this.type = type;
    this.def = def;
    this.x = x;
    this.y = y;
    this.w = def.w;
    this.h = def.h;
    this.vx = 0;
    this.vy = 0;
    this.dir = -1;                       // -1 = left, 1 = right
    this.maxHealth = def.health;
    this.health = def.health;
    this.xpValue = def.xp;
    this.contactDamage = def.contactDamage;
    this.dead = false;
    this.onGround = false;
    this.patrolMin = patrolMin;
    this.patrolMax = patrolMax;

    this.stunTimer = 0;                  // > 0 while knocked back (AI paused)
    this.hitFlash = 0;                   // > 0 while flashing white
    this.lastSwingId = 0;                // last player swing that damaged us

    // Randomised start so groups of the same type don't act in lockstep.
    this.cooldown = (def.cooldown ?? 0) * (0.5 + Math.random() * 0.5);
    this.windupTimer = 0;                // shooter telegraph
    this.shootTimer = 0;
    this.jumperWindupTimer = 0;
    this.jumperInFlight = false;
    this.landTimer = 0;
    this.shots = [];                     // projectiles waiting to be collected by Game
    this.animator = new Animator(getSheet(type)); // sheet names match enemy type names
  }

  /** Game collects fired projectiles each step. */
  drainShots() {
    const out = this.shots;
    this.shots = [];
    return out;
  }

  update(dt, world, player) {
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.shootTimer = Math.max(0, this.shootTimer - dt);
    this.landTimer = Math.max(0, this.landTimer - dt);

    const stunned = this.stunTimer > 0;

    if (stunned) {
      // Knockback: momentum bleeds off, AI paused, any telegraph is cancelled.
      this.stunTimer -= dt;
      this.windupTimer = 0;
      this.jumperWindupTimer = 0;
      this.vx = approach(this.vx, 0, ENEMY_KNOCKBACK_FRICTION * dt);
    } else if (this.def.ai === 'patrol') {
      this.#patrol(world);
    } else if (this.def.ai === 'jump') {
      this.#jumper(dt, player);
    } else if (this.def.ai === 'shoot') {
      this.#shooter(dt, player);
    }

    this.vy = Math.min(this.vy + GRAVITY * dt, TERMINAL_VELOCITY);

    const result = moveAndCollide(this, world, dt);
    this.onGround = result.onGround;
    if (this.def.ai === 'jump' && this.jumperInFlight && result.onGround) {
      this.jumperInFlight = false;
      this.landTimer = JUMPER_LAND_TIME;
    }

    // Patrollers reverse on hitting a wall (wallDir = direction we were moving).
    if (result.wallDir !== 0 && !stunned && this.def.ai === 'patrol') {
      this.dir = -result.wallDir;
    }
    this.#updateAnimation(dt);
  }

  // ---------------------------------------------------------------- AI ----

  #patrol(world) {
    if (this.onGround && !this.#hasGroundAhead(world)) this.dir *= -1;
    if (this.x <= this.patrolMin) this.dir = 1;
    else if (this.x + this.w >= this.patrolMax) this.dir = -1;
    this.vx = this.dir * this.def.speed;
  }

  #jumper(dt, player) {
    // Airborne: committed to the arc, keep the velocity the leap gave us.
    if (!this.onGround) return;

    this.vx = approach(this.vx, 0, JUMPER_GROUND_STOP * dt);

    if (this.jumperWindupTimer > 0) {
      this.jumperWindupTimer = Math.max(0, this.jumperWindupTimer - dt);
      if (this.jumperWindupTimer === 0) {
        this.vy = -this.def.jumpSpeed;
        this.vx = this.dir * this.def.speed;
        this.cooldown = this.def.cooldown;
        this.jumperInFlight = true;
        this.onGround = false;
      }
      return;
    }

    const dx = player.x + player.w / 2 - (this.x + this.w / 2);
    const dy = player.y - this.y;
    const inRange =
      Math.abs(dx) < this.def.aggroRange && Math.abs(dy) < this.def.aggroRangeY;
    if (!inRange) return;

    this.dir = dx < 0 ? -1 : 1;
    if (this.cooldown <= 0) {
      this.jumperWindupTimer = JUMPER_WINDUP_TIME;
    }
  }

  #shooter(dt, player) {
    this.vx = 0;

    const dx = player.x + player.w / 2 - (this.x + this.w / 2);
    const dy = player.y - this.y;
    const inRange = Math.abs(dx) < this.def.range && Math.abs(dy) < this.def.rangeY;
    if (inRange) this.dir = dx < 0 ? -1 : 1;

    if (this.windupTimer > 0) {
      this.windupTimer -= dt;
      if (this.windupTimer <= 0) this.#fire();
    } else if (inRange && this.cooldown <= 0) {
      this.windupTimer = this.def.windup;   // start telegraph (turns yellow)
      this.cooldown = this.def.cooldown;
    }
  }

  #fire() {
    this.shootTimer = 0.2;
    this.shots.push({
      x: this.dir > 0 ? this.x + this.w + 4 : this.x - 4,
      y: this.y + this.h * 0.35,
      vx: this.dir * this.def.projectileSpeed,
      vy: 0,
      damage: this.def.projectileDamage,
    });
  }

  // ------------------------------------------------------------ Combat ----

  /**
   * Apply sword damage. A swing damages each enemy at most once: the
   * player's swingId increments per swing, and we remember the last one
   * that hit us. Returns true if damage was actually applied.
   */
  takeHit(swingId, damage, knockDir, knockbackScale = 1, verticalKnockback = true) {
    if (this.dead || swingId === this.lastSwingId) return false;
    this.lastSwingId = swingId;

    this.health -= damage;
    this.hitFlash = ENEMY_FLASH_TIME;
    this.stunTimer = ENEMY_STUN_TIME;
    this.vx = knockDir * ENEMY_KNOCKBACK_X * knockbackScale;
    if (verticalKnockback) this.vy = -ENEMY_KNOCKBACK_Y * knockbackScale;
    this.onGround = false;

    if (this.health <= 0) this.dead = true;
    return true;
  }

  /** Probe a point just ahead of and below the feet; false = ledge. */
  #hasGroundAhead(world) {
    const probeX = this.dir > 0 ? this.x + this.w + 1 : this.x - 1;
    return world.hasGroundAt(probeX, this.y + this.h + 4);
  }

  // ---------------------------------------------------------- Rendering ----

  #updateAnimation(dt) {
    const a = this.animator;

    if (this.stunTimer > 0) a.play('hurt');
    else if (this.def.ai === 'patrol') a.play('walk');
    else if (this.def.ai === 'jump') {
      if (!this.onGround) a.play('air');
      else if (this.jumperWindupTimer > 0) a.play('windup');
      else if (this.landTimer > 0) a.play('land');
      else a.play('idle');
    } else if (this.shootTimer > 0) a.play('cast');
    else a.play(this.windupTimer > 0 ? 'windup' : 'idle');

    a.update(dt);
  }

  render(ctx) {
    this.animator.drawFor(ctx, this, { flip: this.dir < 0, flash: this.hitFlash > 0 });

    // Health bar
    const frac = Math.max(0, this.health / this.maxHealth);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(this.x, this.y - 8, this.w, 4);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(this.x, this.y - 8, this.w * frac, 4);
  }
}